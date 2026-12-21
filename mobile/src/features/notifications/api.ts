import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { api, queryClient, requireApiUrl } from '../../shared/api/client';
import { orderSchema, type Order } from '../orders/model';
import { useOrderSession, type Session } from '../orders/session';

const kind = z.enum([
  'NEW_ORDER',
  'PREPARING',
  'DELIVERING',
  'ARRIVED',
  'REJECTED',
  'PAYMENT_CONFIRMED',
  'PAYMENT_REJECTED',
]);
const payload = z.object({ eventId: z.uuid(), orderId: z.uuid(), type: kind });
const item = z.object({
  id: z.uuid(),
  orderId: z.uuid(),
  type: kind,
  isRead: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});
const page = z.object({ items: z.array(item), nextCursor: z.string().min(1).nullable() });
export type Push = z.infer<typeof payload>;
export type Notice = z.infer<typeof item>;

export function parsePush(data: unknown, session: Session) {
  const result = payload.safeParse(data);
  if (!result.success || (result.data.type === 'NEW_ORDER') !== (session.user.role === 'SHOP'))
    return null;
  return result.data;
}

function auth(actor: Session) {
  requireApiUrl();
  return { headers: { Authorization: 'Bearer ' + actor.accessToken } };
}

export async function bindDevice(actor: Session, id: string, expoPushToken?: string) {
  const path = '/devices/' + z.uuid().parse(id);
  if (expoPushToken === undefined) await api.delete(path, auth(actor));
  else await api.put(path, { expoPushToken }, auth(actor));
}
function assertCurrent(actor: Session) {
  if (useOrderSession.getState().actor !== actor) throw Error('Session changed');
}
export function inbox(actor: Session) {
  return infiniteQueryOptions({
    queryKey: ['notifications', actor.user.role, actor.user.id],
    staleTime: 0,
    refetchInterval: 15000,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.get<unknown>('/notifications', {
        ...auth(actor),
        params: { cursor: pageParam },
        signal,
      });
      assertCurrent(actor);
      return page.parse(data);
    },
    getNextPageParam: (p: z.infer<typeof page>) => p.nextCursor ?? undefined,
  });
}

function orderKey(actor: Session, id: string) {
  return actor.user.role === 'SHOP'
    ? ['shop-order', actor.user.id, id]
    : ['orders', actor.user.id, 'detail', id];
}

// Use the receipt code if known, otherwise distinguish simultaneous orders without fetching every receipt.
export function reference(actor: Session, id: string) {
  const cached = queryClient.getQueryData<Order>(orderKey(actor, id));
  return cached ? 'Đơn ' + cached.code : 'ID …' + id.slice(-6).toUpperCase();
}
async function readOrder(actor: Session, id: string, signal?: AbortSignal) {
  assertCurrent(actor);
  const path = actor.user.role === 'SHOP' ? '/shops/me/orders/' : '/orders/';
  const { data } = await api.get<unknown>(path + z.uuid().parse(id), { ...auth(actor), signal });
  assertCurrent(actor);
  const order = orderSchema.parse(data);
  if (order.id !== id) throw Error('Order mismatch');
  const prior = queryClient.getQueryData<Order>(orderKey(actor, id));
  return prior && prior.version > order.version ? prior : order;
}

export function shopOrder(actor: Session, id: string) {
  return queryOptions({
    queryKey: orderKey(actor, id),
    queryFn: ({ signal }) => readOrder(actor, id, signal),
    staleTime: 0,
  });
}

// Never navigate using an arbitrary URL or a cached order from a push.
export async function resolveNotice(actor: Session, push: Push, open: boolean) {
  if (!parsePush(push, actor)) throw Error('Unexpected notification');
  const order = await readOrder(actor, push.orderId);
  if (open) {
    const { data } = await api.patch<unknown>(
      '/notifications/' + push.eventId,
      { isRead: true },
      auth(actor),
    );
    assertCurrent(actor);
    const confirmed = item.parse(data);
    if (
      !confirmed.isRead ||
      confirmed.id !== push.eventId ||
      confirmed.type !== push.type ||
      confirmed.orderId !== order.id
    )
      throw Error('Notification mismatch');
  }
  assertCurrent(actor);
  const current = queryClient.setQueryData<Order>(orderKey(actor, order.id), (prev) =>
    prev && prev.version > order.version ? prev : order,
  );
  void queryClient.invalidateQueries({
    queryKey: ['notifications', actor.user.role, actor.user.id],
  });
  if (actor.user.role === 'STUDENT')
    void queryClient.invalidateQueries({ queryKey: ['orders', actor.user.id, 'list'] });
  return current ?? order;
}

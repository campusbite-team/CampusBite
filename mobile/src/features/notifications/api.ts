import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { api, queryClient, requireApiUrl } from '../../shared/api/client';
import { orderSchema, type Order } from '../orders/model';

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
/** `epoch` changes on every sign-in and sign-out, but not when a token is renewed. */
export type Actor = { id: string; role: 'STUDENT' | 'SHOP'; epoch: number };
type Account = Pick<Actor, 'id' | 'role'>;
export type Push = z.infer<typeof payload>;
export type Notice = z.infer<typeof item>;

export function parsePush(data: unknown, actor: Account) {
  const result = payload.safeParse(data);
  if (!result.success || (result.data.type === 'NEW_ORDER') !== (actor.role === 'SHOP'))
    return null;
  return result.data;
}

// The shared client adds the token of the current session, and the server binds the device to it.
export async function bindDevice(id: string, expoPushToken?: string) {
  requireApiUrl();
  const path = '/devices/' + z.uuid().parse(id);
  if (expoPushToken === undefined) await api.delete(path);
  else await api.put(path, { expoPushToken });
}
export function inbox(actor: Account) {
  return infiniteQueryOptions({
    queryKey: ['notifications', actor.role, actor.id],
    staleTime: 0,
    refetchInterval: 15000,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      requireApiUrl();
      const { data } = await api.get<unknown>('/notifications', {
        params: { cursor: pageParam },
        signal,
      });
      return page.parse(data);
    },
    getNextPageParam: (p: z.infer<typeof page>) => p.nextCursor ?? undefined,
  });
}

function orderKey(actor: Account, id: string) {
  return actor.role === 'SHOP' ? ['shop-order', actor.id, id] : ['orders', actor.id, 'detail', id];
}

// Use the receipt code if known, otherwise distinguish simultaneous orders without fetching every receipt.
export function reference(actor: Account, id: string) {
  const cached = queryClient.getQueryData<Order>(orderKey(actor, id));
  return cached ? 'Đơn ' + cached.code : 'ID …' + id.slice(-6).toUpperCase();
}
async function readOrder(actor: Account, id: string, signal?: AbortSignal) {
  requireApiUrl();
  const path = actor.role === 'SHOP' ? '/shops/me/orders/' : '/orders/';
  const { data } = await api.get<unknown>(path + z.uuid().parse(id), { signal });
  const order = orderSchema.parse(data);
  if (order.id !== id) throw Error('Order mismatch');
  const prior = queryClient.getQueryData<Order>(orderKey(actor, id));
  return prior && prior.version > order.version ? prior : order;
}

export function shopOrder(actor: Account, id: string) {
  return queryOptions({
    queryKey: orderKey(actor, id),
    queryFn: ({ signal }) => readOrder(actor, id, signal),
    staleTime: 0,
  });
}

// Never navigate using an arbitrary URL or a cached order from a push.
// The caller tells whether the account is still signed in: these requests are not queries, so signing
// out doesn't cancel them.
export async function resolveNotice(
  actor: Account,
  push: Push,
  open: boolean,
  isCurrent: () => boolean,
) {
  const assertCurrent = () => {
    if (!isCurrent()) throw Error('Session changed');
  };
  if (!parsePush(push, actor)) throw Error('Unexpected notification');
  const order = await readOrder(actor, push.orderId);
  assertCurrent();
  if (open) {
    const { data } = await api.patch<unknown>('/notifications/' + push.eventId, {
      isRead: true,
    });
    const confirmed = item.parse(data);
    if (
      !confirmed.isRead ||
      confirmed.id !== push.eventId ||
      confirmed.type !== push.type ||
      confirmed.orderId !== order.id
    )
      throw Error('Notification mismatch');
  }
  assertCurrent();
  const current = queryClient.setQueryData<Order>(orderKey(actor, order.id), (prev) =>
    prev && prev.version > order.version ? prev : order,
  );
  void queryClient.invalidateQueries({
    queryKey: ['notifications', actor.role, actor.id],
  });
  if (actor.role === 'STUDENT')
    void queryClient.invalidateQueries({ queryKey: ['orders', actor.id, 'list'] });
  return current ?? order;
}

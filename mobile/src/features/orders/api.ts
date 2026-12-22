import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { api, queryClient, requireApiUrl } from '../../shared/api/client';
import { writePayment } from '../payments/api';
import { canReportPayment } from '../payments/model';
import { groupOf, orderSchema, pageSchema, type Group, type Order } from './model';

const detailKey = (userId: string, id: string) => ['orders', userId, 'detail', id] as const;
const listKey = (userId: string) => ['orders', userId, 'list'] as const;

type OrderRequest =
  | { method: 'GET'; signal: AbortSignal; params?: Record<string, string | undefined> }
  | { method: 'PATCH'; data: { status: 'CANCELLED' } };

// The shared client adds the token and renews it. Reads always pass `signal`: switching accounts
// cancels every query, and axios then rejects a late response instead of caching it.
async function request(path: string, options: OrderRequest) {
  requireApiUrl();
  const { data } = await api.request<unknown>({ ...options, url: path });
  return data;
}

function latest(userId: string, order: Order) {
  const cached = queryClient.getQueryData<Order>(detailKey(userId, order.id));
  return cached && cached.version > order.version ? cached : order;
}

export function orderList(uid: string, group: Group) {
  return infiniteQueryOptions({
    queryKey: [...listKey(uid), group],
    initialPageParam: undefined as string | undefined,
    staleTime: 0,
    queryFn: async ({ pageParam, signal }) => {
      const page = pageSchema.parse(
        await request('/orders', {
          method: 'GET',
          signal,
          params: { group, cursor: pageParam },
        }),
      );
      const items = page.items.map((order) => {
        const current = latest(uid, order);
        if (current === order) queryClient.setQueryData(detailKey(uid, order.id), order);
        return current;
      });
      return { ...page, items };
    },
    getNextPageParam: (page: z.infer<typeof pageSchema>) => page.nextCursor ?? undefined,
  });
}

export function isMissingOrder(error: unknown) {
  return isAxiosError(error) && [400, 404].includes(error.response?.status ?? 0);
}

export function trackingInterval(order?: Order, error?: unknown) {
  if (isMissingOrder(error)) return false;
  return order && groupOf(order.status) === 'active' ? 10000 : false;
}

export function orderDetail(uid: string, id: string) {
  return queryOptions<Order>({
    queryKey: detailKey(uid, id),
    staleTime: 0,
    refetchInterval: (query) => trackingInterval(query.state.data, query.state.error),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const order = orderSchema.parse(
        await request('/orders/' + z.uuid().parse(id), { method: 'GET', signal }),
      );
      if (order.id !== id) throw new Error('Order ID mismatch');
      const prior = queryClient.getQueryData<Order>(detailKey(uid, id));
      if (order.version > (prior?.version ?? 0) && (prior || groupOf(order.status) === 'closed')) {
        void queryClient.invalidateQueries({ queryKey: listKey(uid) });
      }
      return latest(uid, order);
    },
  });
}

export function isTransitionConflict(error: unknown) {
  return (
    isAxiosError(error) &&
    error.response?.status === 409 &&
    error.response.data?.code === 'INVALID_TRANSITION'
  );
}

export async function reportOrderPayment(uid: string, viewed: Order, isCurrent: () => boolean) {
  const key = detailKey(uid, viewed.id);
  const current = queryClient.getQueryData<Order>(key);
  if (
    !isCurrent() ||
    !current ||
    current.version !== viewed.version ||
    !canReportPayment(current)
  ) {
    throw new Error('Payment order changed');
  }
  const saved = orderSchema
    .refine(
      (order) =>
        order.id === current.id &&
        order.restaurantId === current.restaurantId &&
        order.paymentMethod === 'QR' &&
        order.paymentStatus === 'REPORTED' &&
        order.version > current.version,
    )
    .parse(await writePayment(current, { kind: 'report' }));
  if (!isCurrent()) return;
  await queryClient.cancelQueries({ queryKey: key, exact: true }, { silent: true });
  if (!isCurrent() || !queryClient.getQueryData(key)) return;
  queryClient.setQueryData(key, latest(uid, saved));
  void queryClient.invalidateQueries({ queryKey: listKey(uid) });
}

export async function cancelOrder(uid: string, id: string) {
  const queryKey = detailKey(uid, id);
  const prior = queryClient.getQueryData<Order>(queryKey);
  if (prior?.status !== 'PENDING') throw new Error('Order is no longer pending');
  try {
    const updated = orderSchema.parse(
      await request('/orders/' + z.uuid().parse(id), {
        method: 'PATCH',
        data: { status: 'CANCELLED' },
      }),
    );
    if (updated.id !== id || updated.status !== 'CANCELLED' || updated.version <= prior.version) {
      throw new Error('Unexpected cancellation response');
    }
    // Signing out clears the cache. Never put the previous account's order back.
    const cleared = () => !queryClient.getQueryData(queryKey);
    if (cleared()) return;
    // Settle the old GET before publishing the receipt. Its abort isn't a network error.
    await queryClient.cancelQueries({ queryKey, exact: true }, { silent: true });
    if (cleared()) return;
    queryClient.setQueryData(queryKey, latest(uid, updated));
    void queryClient.invalidateQueries({ queryKey: listKey(uid) });
  } catch (error) {
    // A timeout may also mean the server already applied the change. Only retry the read.
    void queryClient.invalidateQueries({ queryKey, exact: true });
    throw error;
  }
}

import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { api, queryClient, requireApiUrl } from '../../shared/api/client';
import { orderSchema, pageSchema, type Group, type Order } from './model';

const detailKey = (userId: string, id: string) => ['orders', userId, 'detail', id] as const;
const listKey = (userId: string) => ['orders', userId, 'list'] as const;

// The shared client adds the token and renews it. Always pass `signal`: switching accounts cancels
// every query, and axios then rejects a late response instead of caching the previous account's orders.
async function read(
  path: string,
  signal: AbortSignal,
  params?: Record<string, string | undefined>,
) {
  requireApiUrl();
  const { data } = await api.get<unknown>(path, { params, signal });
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
      const page = pageSchema.parse(await read('/orders', signal, { group, cursor: pageParam }));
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

export function orderDetail(uid: string, id: string) {
  return queryOptions({
    queryKey: detailKey(uid, id),
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const order = orderSchema.parse(await read('/orders/' + z.uuid().parse(id), signal));
      if (order.id !== id) throw new Error('Order ID mismatch');
      const prior = queryClient.getQueryData<Order>(detailKey(uid, id));
      if (prior && order.version > prior.version) {
        void queryClient.invalidateQueries({ queryKey: listKey(uid) });
      }
      return latest(uid, order);
    },
  });
}

import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { api, queryClient, requireApiUrl } from '../../shared/api/client';
import { orderSchema, pageSchema, type Group, type Order } from './model';
import { setOrderSession, useOrderSession, type StudentSession } from './session';

const detailKey = (userId: string, id: string) => ['orders', userId, 'detail', id] as const;
const listKey = (userId: string) => ['orders', userId, 'list'] as const;

async function read(
  session: StudentSession,
  path: string,
  signal: AbortSignal,
  params?: Record<string, string | undefined>,
) {
  requireApiUrl();
  try {
    const response = await api.get<unknown>(path, {
      params,
      signal,
      headers: { Authorization: 'Bearer ' + session.accessToken },
    });
    if (signal.aborted || useOrderSession.getState().session?.user.id !== session.user.id)
      throw new Error('Session changed');
    return response.data;
  } catch (error) {
    if (
      isAxiosError(error) &&
      [401, 403].includes(error.response?.status ?? 0) &&
      useOrderSession.getState().session === session
    ) {
      setOrderSession(null);
    }
    throw error;
  }
}

function latest(userId: string, order: Order) {
  const cached = queryClient.getQueryData<Order>(detailKey(userId, order.id));
  return cached && cached.version > order.version ? cached : order;
}

export function orderList(session: StudentSession, group: Group) {
  const uid = session.user.id;
  return infiniteQueryOptions({
    queryKey: [...listKey(uid), group],
    initialPageParam: undefined as string | undefined,
    staleTime: 0,
    queryFn: async ({ pageParam, signal }) => {
      const page = pageSchema.parse(
        await read(session, '/orders', signal, { group, cursor: pageParam }),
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

export function orderDetail(session: StudentSession, id: string) {
  const uid = session.user.id;
  return queryOptions({
    queryKey: detailKey(uid, id),
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const order = orderSchema.parse(await read(session, '/orders/' + z.uuid().parse(id), signal));
      if (order.id !== id) throw new Error('Order ID mismatch');
      const prior = queryClient.getQueryData<Order>(detailKey(uid, id));
      if (prior && order.version > prior.version) {
        void queryClient.invalidateQueries({ queryKey: listKey(uid) });
      }
      return latest(uid, order);
    },
  });
}

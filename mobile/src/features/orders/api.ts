import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { api, queryClient, requireApiUrl } from '../../shared/api/client';
import { groupOf, orderSchema, pageSchema, type Group, type Order } from './model';
import { setOrderSession, useOrderSession, type StudentSession } from './session';

const detailKey = (userId: string, id: string) => ['orders', userId, 'detail', id] as const;
const listKey = (userId: string) => ['orders', userId, 'list'] as const;

type OrderRequest =
  | { method: 'GET'; signal: AbortSignal; params?: Record<string, string | undefined> }
  | { method: 'PATCH'; data: { status: 'CANCELLED' } };

async function request(session: StudentSession, path: string, options: OrderRequest) {
  const current = () => useOrderSession.getState().session === session;
  if (!current()) throw new Error('Session changed');
  requireApiUrl();
  try {
    const response = await api.request<unknown>({
      ...options,
      url: path,
      headers: { Authorization: 'Bearer ' + session.accessToken },
    });
    if (!current() || (options.method === 'GET' && options.signal.aborted))
      throw new Error('Session changed');
    return response.data;
  } catch (error) {
    if (isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0) && current()) {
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
        await request(session, '/orders', {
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

export function trackingInterval(order?: Order) {
  return order && groupOf(order.status) === 'active' ? 10000 : false;
}

export function orderDetail(session: StudentSession, id: string) {
  const uid = session.user.id;
  return queryOptions<Order>({
    queryKey: detailKey(uid, id),
    staleTime: 0,
    refetchInterval: (query) => trackingInterval(query.state.data),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const order = orderSchema.parse(
        await request(session, '/orders/' + z.uuid().parse(id), { method: 'GET', signal }),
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

export async function cancelOrder(session: StudentSession, id: string) {
  const uid = session.user.id;
  const queryKey = detailKey(uid, id);
  const prior = queryClient.getQueryData<Order>(queryKey);
  if (prior?.status !== 'PENDING') throw new Error('Order is no longer pending');
  try {
    const updated = orderSchema.parse(
      await request(session, '/orders/' + z.uuid().parse(id), {
        method: 'PATCH',
        data: { status: 'CANCELLED' },
      }),
    );
    if (updated.id !== id || updated.status !== 'CANCELLED' || updated.version <= prior.version) {
      throw new Error('Unexpected cancellation response');
    }
    if (useOrderSession.getState().session !== session) return;
    // A GET started before the PATCH must not restore the pending order.
    void queryClient.cancelQueries({ queryKey, exact: true }, { revert: false });
    queryClient.setQueryData(queryKey, latest(uid, updated));
    void queryClient.invalidateQueries({ queryKey: listKey(uid) });
  } catch (error) {
    // A timeout may also mean the server already applied the change. Only retry the read.
    if (useOrderSession.getState().session === session) {
      void queryClient.invalidateQueries({ queryKey, exact: true });
    }
    throw error;
  }
}

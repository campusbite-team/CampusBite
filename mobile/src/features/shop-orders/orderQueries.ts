import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { queryClient } from '../../shared/api/client';
import { writePayment, type Reconciliation } from '../payments/api';
import { canReconcilePayment, isOpenQr } from '../payments/model';
import {
  advanceShopOrder,
  getShopOrder,
  getShopOrders,
  getShopOverview,
  getPendingOrderCount,
  type ShopOrderAccount,
} from './api/orders';
import { newestOrder, order, type OrderAction, type OrderFilter, type ShopOrder } from './model';
import { applyOrderToCache, rememberOrder, shopOrderKeys } from './orderCache';

function useOrdersFocused() {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

export function useShopOverview(account: ShopOrderAccount) {
  const focused = useOrdersFocused();
  return useQuery({
    queryKey: shopOrderKeys.overview(account),
    queryFn: ({ signal }) => getShopOverview(account.shopId, signal),
    enabled: focused,
    staleTime: 0,
    refetchOnWindowFocus: 'always',
  });
}

export function usePendingOrderCount(account?: ShopOrderAccount) {
  const focused = useOrdersFocused();
  return useQuery({
    queryKey: account
      ? shopOrderKeys.pendingCount(account)
      : ['shop-orders', 'pendingCount', 'none'],
    queryFn: ({ signal }) => getPendingOrderCount(signal),
    enabled: focused && Boolean(account),
    staleTime: 0,
    refetchOnWindowFocus: 'always',
    refetchInterval: 3000,
  });
}

export function useShopOrders(account: ShopOrderAccount, filter: OrderFilter) {
  const client = useQueryClient();
  const focused = useOrdersFocused();
  return useInfiniteQuery({
    queryKey: shopOrderKeys.list(account, filter),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const page = await getShopOrders(account.shopId, filter, pageParam, signal);
      // React Native's AbortSignal has no throwIfAborted().
      if (signal.aborted) throw new Error('Request aborted');
      return {
        ...page,
        items: page.items
          .map((item) => rememberOrder(client, account, item))
          .filter((item) => filter === 'all' || item.status === filter),
      };
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: focused,
    staleTime: 0,
    refetchInterval: 15000,
    refetchOnWindowFocus: 'always',
  });
}

export function useShopOrder(account: ShopOrderAccount, id: string) {
  const client = useQueryClient();
  const focused = useOrdersFocused();
  const queryKey = shopOrderKeys.detail(account, id);
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const refreshed = await getShopOrder(account.shopId, id, signal);
      if (signal.aborted) throw new Error('Request aborted');
      return newestOrder(client.getQueryData<ShopOrder>(queryKey), refreshed);
    },
    structuralSharing: (old, next) => newestOrder(old as ShopOrder | undefined, next as ShopOrder),
    enabled: focused,
    staleTime: 0,
    refetchInterval: ({ state }) => (state.data && isOpenQr(state.data) ? 10000 : false),
    refetchOnWindowFocus: 'always',
  });
}

export async function reconcileShopPayment(
  account: ShopOrderAccount,
  viewed: ShopOrder,
  action: Reconciliation,
  isCurrent: () => boolean,
) {
  const key = shopOrderKeys.detail(account, viewed.id);
  const lists = shopOrderKeys.lists(account);
  const current = queryClient.getQueryData<ShopOrder>(key);
  if (
    !isCurrent() ||
    !current ||
    current.version !== viewed.version ||
    !canReconcilePayment(current)
  ) {
    throw new Error('Payment order changed');
  }
  const paymentStatus = action.kind === 'confirm' ? 'PAID' : 'UNPAID';
  const saved = order
    .refine(
      (updated) =>
        updated.id === current.id &&
        updated.restaurantId === account.shopId &&
        updated.paymentMethod === 'QR' &&
        updated.paymentStatus === paymentStatus &&
        updated.version > current.version,
    )
    .parse(await writePayment(current, action));
  if (!isCurrent()) return;
  await Promise.all([
    queryClient.cancelQueries({ queryKey: key, exact: true }),
    queryClient.cancelQueries({ queryKey: lists }),
  ]);
  if (!isCurrent() || !queryClient.getQueryData(key)) return;
  applyOrderToCache(queryClient, account, saved);
  void queryClient.invalidateQueries({ queryKey: lists });
}

export function useAdvanceShopOrder(account: ShopOrderAccount, id: string) {
  const client = useQueryClient();
  const detailKey = shopOrderKeys.detail(account, id);
  const listsKey = shopOrderKeys.lists(account);
  return useMutation({
    mutationFn: (action: OrderAction) => advanceShopOrder(account.shopId, id, action),
    onSuccess: async (saved) => {
      await Promise.all([
        client.cancelQueries({ queryKey: detailKey }),
        client.cancelQueries({ queryKey: listsKey }),
      ]);
      if (client.getQueryData(detailKey)) {
        applyOrderToCache(client, account, saved);
      }
    },
    onSettled: (_saved, _error, action) => {
      void client.invalidateQueries({ queryKey: listsKey });
      void client.invalidateQueries({ queryKey: shopOrderKeys.pendingCount(account) });
      if (action.status === 'COMPLETED') {
        void client.invalidateQueries({ queryKey: shopOrderKeys.overview(account) });
      }
    },
    retry: false,
  });
}

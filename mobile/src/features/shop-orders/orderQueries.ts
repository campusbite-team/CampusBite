import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  advanceShopOrder,
  getShopCompletedToday,
  getShopOrder,
  getShopOrders,
  type ShopOrderAccount,
} from './api/orders';
import { newestOrder, type OrderAction, type OrderFilter, type ShopOrder } from './model';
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

export function useShopCompletedToday(account: ShopOrderAccount) {
  const focused = useOrdersFocused();
  return useQuery({
    queryKey: shopOrderKeys.completedToday(account),
    queryFn: ({ signal }) => getShopCompletedToday(account.shopId, signal),
    enabled: focused,
    staleTime: 0,
    refetchOnWindowFocus: 'always',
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
    refetchOnWindowFocus: 'always',
  });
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
      if (action.status === 'COMPLETED') {
        void client.invalidateQueries({ queryKey: shopOrderKeys.completedToday(account) });
      }
    },
    retry: false,
  });
}

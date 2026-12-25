import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { ShopOrderAccount } from './api/orders';
import { newestOrder, type OrderFilter, type OrderPage, type ShopOrder } from './model';

export const shopOrderKeys = {
  scope: (account: ShopOrderAccount) =>
    ['shop-orders', account.scope, account.userId, account.shopId] as const,
  lists: (account: ShopOrderAccount) => [...shopOrderKeys.scope(account), 'list'] as const,
  list: (account: ShopOrderAccount, filter: OrderFilter) =>
    [...shopOrderKeys.lists(account), filter] as const,
  detail: (account: ShopOrderAccount, id: string) =>
    [...shopOrderKeys.scope(account), 'detail', id] as const,
  overview: (account: ShopOrderAccount) => [...shopOrderKeys.scope(account), 'overview'] as const,
  pendingCount: (account: ShopOrderAccount) =>
    [...shopOrderKeys.scope(account), 'pending-count'] as const,
};

export function rememberOrder(client: QueryClient, account: ShopOrderAccount, incoming: ShopOrder) {
  const key = shopOrderKeys.detail(account, incoming.id);
  return (
    client.setQueryData<ShopOrder>(key, (current) => newestOrder(current, incoming)) ?? incoming
  );
}

export function applyOrderToCache(
  client: QueryClient,
  account: ShopOrderAccount,
  incoming: ShopOrder,
) {
  const saved = rememberOrder(client, account, incoming);
  const lists = client.getQueriesData<InfiniteData<OrderPage>>({
    queryKey: shopOrderKeys.lists(account),
  });
  for (const [key, data] of lists) {
    if (!data) continue;
    const filter = key.at(-1);
    const belongs = filter === 'all' || filter === saved.status;
    client.setQueryData<InfiniteData<OrderPage>>(key, {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: page.items.flatMap((item) =>
          item.id !== saved.id ? [item] : belongs ? [newestOrder(item, saved)] : [],
        ),
      })),
    });
  }
}

import { z } from 'zod';
import { api, requireApiUrl } from '../../../shared/api/client';
import { order, orderAction, orderPage, type OrderAction, type OrderFilter } from '../model';

const account = z.discriminatedUnion('role', [
  z.object({ id: z.uuid(), role: z.literal('SHOP'), shopId: z.uuid() }),
  z.object({ id: z.uuid(), role: z.literal('STUDENT') }),
]);
const shopSummary = z.object({
  restaurant: z.object({ id: z.uuid() }),
  completedToday: z.number().int().nonnegative(),
});

export type ShopOrderAccount = {
  scope: string;
  userId: string;
  shopId: string;
};

const ordersPath = '/shops/me/orders';

export async function getOrderAccount(signal?: AbortSignal) {
  requireApiUrl();
  const { data } = await api.get<unknown>('/me', { signal });
  return account.parse(data);
}

export async function getShopCompletedToday(shopId: string, signal?: AbortSignal) {
  requireApiUrl();
  const { data } = await api.get<unknown>('/shops/me', { signal });
  return shopSummary.refine((summary) => summary.restaurant.id === shopId).parse(data)
    .completedToday;
}

export async function getShopOrders(
  shopId: string,
  filter: OrderFilter,
  cursor: string | null,
  signal?: AbortSignal,
) {
  requireApiUrl();
  const { data } = await api.get<unknown>(ordersPath, {
    signal,
    params: {
      status: filter === 'all' ? undefined : filter,
      cursor: cursor ?? undefined,
      limit: 20,
    },
  });
  return orderPage
    .refine((page) => page.items.every((item) => item.restaurantId === shopId))
    .parse(data);
}

export async function getShopOrder(shopId: string, id: string, signal?: AbortSignal) {
  requireApiUrl();
  const { data } = await api.get<unknown>(`${ordersPath}/${id}`, { signal });
  return order.refine((item) => item.id === id && item.restaurantId === shopId).parse(data);
}

export async function advanceShopOrder(shopId: string, id: string, action: OrderAction) {
  requireApiUrl();
  const { data } = await api.patch<unknown>(`${ordersPath}/${id}`, orderAction.parse(action));
  return order
    .refine(
      (item) =>
        item.id === id &&
        item.restaurantId === shopId &&
        item.status === action.status &&
        (item.status !== 'PREPARING' || !!item.etaAt) &&
        (item.status !== 'COMPLETED' || item.paymentStatus === 'PAID'),
    )
    .parse(data);
}

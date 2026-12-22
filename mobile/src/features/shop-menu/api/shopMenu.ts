import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { api, requireApiUrl } from '../../../shared/api/client';
import { menuDish, shopMenu, type MenuDish } from '../model';

export type ShopMenuKey = readonly ['shop-menu', shopId: string, epoch: number];
type AvailabilityChange = { dishId: string; isAvailable: boolean };

export async function getShopMenu(signal?: AbortSignal) {
  requireApiUrl();
  const { data } = await api.get<unknown>('/shops/me/dishes', { signal });
  return shopMenu.parse(data);
}

async function patchDishAvailability({ dishId, isAvailable }: AvailabilityChange) {
  requireApiUrl();
  const { data } = await api.patch<unknown>(`/shops/me/dishes/${dishId}`, { isAvailable });
  return menuDish.refine((dish) => dish.id === dishId).parse(data);
}

export function dishAvailabilityMutation(
  client: QueryClient,
  queryKey: ShopMenuKey,
): UseMutationOptions<MenuDish, Error, AvailabilityChange> {
  const menuQuery = { queryKey, exact: true };

  return {
    mutationFn: patchDishAvailability,
    onMutate: () => client.cancelQueries(menuQuery),
    onSuccess: async (savedDish) => {
      // Lần tải thực đơn bắt đầu trong lúc lưu có thể mang dữ liệu cũ về.
      await client.cancelQueries(menuQuery);
      client.setQueryData<MenuDish[]>(queryKey, (menu) =>
        menu?.map((dish) => (dish.id === savedDish.id ? savedDish : dish)),
      );
    },
    onError: () => {
      // Hết thời gian chờ vẫn có thể đã ghi thành công. Kiểm tra lại bằng GET.
      void client.invalidateQueries(menuQuery);
    },
  };
}

import type { QueryClient, UseMutationOptions } from '@tanstack/react-query';
import { setShopOpen, type ShopOrderAccount, type ShopOverview } from '../shop-orders/api/orders';
import { shopOrderKeys } from '../shop-orders/orderCache';

type SavedShop = ShopOverview['restaurant'];

/** Bật hoặc tạm ngưng nhận đơn mới. Màn hình chỉ đổi trạng thái sau khi server xác nhận. */
export function shopAvailabilityMutation(
  client: QueryClient,
  account: ShopOrderAccount,
): UseMutationOptions<SavedShop, Error, boolean> {
  const overview = { queryKey: shopOrderKeys.overview(account), exact: true };

  return {
    mutationFn: (isOpen) => setShopOpen(account.shopId, isOpen),
    onMutate: () => client.cancelQueries(overview),
    onSuccess: async (restaurant) => {
      // Lần tải bắt đầu trong lúc lưu có thể mang trạng thái cũ về.
      await client.cancelQueries(overview);
      client.setQueryData<ShopOverview>(
        overview.queryKey,
        (current) => current && { ...current, restaurant },
      );
    },
    // Hết thời gian chờ vẫn có thể đã ghi thành công, còn lần tải bị huỷ ở trên cần chạy lại.
    onSettled: () => {
      void client.invalidateQueries(overview);
    },
  };
}

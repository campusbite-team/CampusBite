import { useQuery } from '@tanstack/react-query';
import { auth, useCurrentUser } from '../auth/session';
import { getShopMenu, type ShopMenuKey } from './api/shopMenu';

/** Khóa cache của thực đơn quán đang đăng nhập, hoặc undefined khi không phải tài khoản quán. */
export function useShopMenuKey(): ShopMenuKey | undefined {
  const user = useCurrentUser();
  const shopId = user?.role === 'SHOP' ? user.shopId : undefined;
  return shopId ? ['shop-menu', shopId, auth.epoch()] : undefined;
}

export function useShopMenu(queryKey: ShopMenuKey) {
  return useQuery({ queryKey, queryFn: ({ signal }) => getShopMenu(signal), gcTime: 0 });
}

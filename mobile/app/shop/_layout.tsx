import {
  ShopOrderScope,
  useShopOrderScope,
} from '../../src/features/shop-orders/components/ShopOrderAccess';
import { RoleTabs, type TabItem } from '../../src/shared/ui/RoleTabs';
import { usePendingOrderCount } from '../../src/features/shop-orders/orderQueries';
import { useCurrentUser } from '../../src/features/auth/session';

function ShopTabs() {
  const user = useCurrentUser();
  const scope = useShopOrderScope();
  const account = user?.shopId ? { scope, userId: user.id, shopId: user.shopId } : undefined;
  const { data: pendingCount } = usePendingOrderCount(account);

  const tabs: TabItem[] = [
    { name: 'index', href: '/shop', label: 'Tổng quan', icon: 'store' },
    {
      name: 'orders',
      href: '/shop/orders',
      label: 'Đơn hàng',
      icon: 'orders',
      badge: pendingCount ?? undefined,
    },
    { name: 'menu', href: '/shop/menu', label: 'Thực đơn', icon: 'menu' },
    { name: 'report', href: '/shop/report', label: 'Báo cáo', icon: 'report' },
  ];
  return <RoleTabs tabs={tabs} />;
}

export default function ShopLayout() {
  return (
    <ShopOrderScope>
      <ShopTabs />
    </ShopOrderScope>
  );
}

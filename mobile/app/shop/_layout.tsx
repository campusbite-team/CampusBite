import { ShopOrderScope } from '../../src/features/shop-orders/components/ShopOrderAccess';
import { RoleTabs, type TabItem } from '../../src/shared/ui/RoleTabs';

const tabs: TabItem[] = [
  { name: 'index', href: '/shop', label: 'Tổng quan', icon: 'store' },
  { name: 'orders', href: '/shop/orders', label: 'Đơn hàng', icon: 'orders' },
  { name: 'menu', href: '/shop/menu', label: 'Thực đơn', icon: 'menu' },
  { name: 'account', href: '/shop/account', label: 'Tài khoản', icon: 'user' },
];

export default function ShopLayout() {
  return (
    <ShopOrderScope>
      <RoleTabs tabs={tabs} />
    </ShopOrderScope>
  );
}

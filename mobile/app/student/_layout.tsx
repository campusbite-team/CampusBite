import { RoleTabs, type TabItem } from '../../src/shared/ui/RoleTabs';

const tabs: TabItem[] = [
  { name: '(discover)', href: '/student', label: 'Khám phá', icon: 'home' },
  { name: 'orders', href: '/student/orders', label: 'Đơn hàng', icon: 'orders' },
  { name: 'profile', href: '/student/profile', label: 'Cá nhân', icon: 'user' },
];

export default function StudentLayout() {
  return <RoleTabs tabs={tabs} />;
}

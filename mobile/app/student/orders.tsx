import { PlaceholderScreen } from '../../src/shared/ui/PlaceholderScreen';

export default function StudentOrders() {
  return (
    <PlaceholderScreen
      title="Đơn hàng"
      icon="orders"
      emptyTitle="Chưa có đơn hàng"
      emptyDetail="Đơn bạn đặt sẽ hiện ở đây cùng trạng thái giao món."
    />
  );
}

import { PlaceholderScreen } from '../../src/shared/ui/PlaceholderScreen';

export default function ShopOrders() {
  return (
    <PlaceholderScreen
      title="Đơn hàng"
      icon="orders"
      emptyTitle="Chưa có đơn nào"
      emptyDetail="Đơn mới, đang nấu và đang giao sẽ hiện ở đây."
    />
  );
}

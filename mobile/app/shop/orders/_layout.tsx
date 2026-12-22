import { Stack } from 'expo-router';
import { colors } from '../../../src/shared/theme';

// Mở chi tiết đơn từ tab khác (H01 · Đơn cần xử lý) vẫn có danh sách nằm dưới, để quay lại và bấm
// tab Đơn hàng đều về được danh sách.
export const unstable_settings = { initialRouteName: 'index' };

export default function OrdersLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}
    />
  );
}

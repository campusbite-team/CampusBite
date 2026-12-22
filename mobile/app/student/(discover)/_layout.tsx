import { Stack } from 'expo-router';
import { colors } from '../../../src/shared/theme';

/**
 * Stack riêng của tab Khám phá: xem quán, xem món vẫn nằm trong tab nên thanh tab luôn hiện,
 * đổi tab rồi quay lại vẫn giữ đúng chỗ đang xem. Bấm lại tab đang mở thì về đầu stack.
 */
export default function DiscoverLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}
    />
  );
}

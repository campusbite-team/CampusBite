import { View } from 'react-native';
import { formatTime } from '../../shared/format';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import type { Order } from './model';
import { arrivalEstimate } from './tracking';

/** Cùng một giờ nhận và mức độ xác nhận trên danh sách lẫn chi tiết đơn. */
export function OrderEta({ order }: { order: Order }) {
  const estimate = arrivalEstimate(order);
  if (!estimate) return null;

  const { at, provisional, overdue } = estimate;
  return (
    <View style={{ gap: space.xs }} accessibilityLiveRegion="polite">
      <AppText variant="section" color={overdue ? colors.warning : colors.ink}>
        {overdue
          ? 'Đã qua giờ dự kiến'
          : provisional
            ? 'Ước tính tới cổng lúc'
            : 'Dự kiến tới cổng lúc'}{' '}
        {formatTime(at)}
      </AppText>
      <AppText color={overdue ? colors.warning : colors.muted}>
        {overdue
          ? 'Chờ quán cập nhật giờ nhận.'
          : provisional
            ? 'Tạm tính 30 phút từ lúc đặt, chưa được quán xác nhận.'
            : 'Theo thời gian quán đã xác nhận.'}
      </AppText>
    </View>
  );
}

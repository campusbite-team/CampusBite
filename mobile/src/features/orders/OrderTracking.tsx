import { StyleSheet, View } from 'react-native';
import { formatTime } from '../../shared/format';
import { statusLabels } from '../../shared/orderTerms';
import { colors } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import type { Order } from './model';
import { timeline } from './tracking';
import { s } from './ui';

type Props = { order: Order };

/** Thẻ 5 mốc tiến trình đơn hàng (nút thao tác đã tách xuống thanh đáy màn hình). */
export default function OrderTracking({ order }: Props) {
  const steps = timeline(order);

  return (
    <Card style={s.card}>
      <AppText style={s.name} accessibilityRole="header">
        Tiến trình đơn hàng
      </AppText>
      <View>
        {steps.map(({ status, at, current }, index) => (
          <View
            key={status}
            style={styles.step}
            accessible
            accessibilityLabel={[
              statusLabels[status],
              current ? 'Hiện tại' : '',
              at ? formatTime(at) : 'Chưa đến',
            ]
              .filter(Boolean)
              .join(', ')}
          >
            <View style={styles.rail}>
              <View style={[styles.dot, at && styles.filled, current && styles.current]}>
                <AppText style={at ? s.buttonText : s.caption}>
                  {at && !current ? '✓' : index + 1}
                </AppText>
              </View>
              {index < steps.length - 1 && (
                <View style={[styles.connector, steps[index + 1].at && styles.filled]} />
              )}
            </View>
            <View style={[s.flex, styles.label, index < steps.length - 1 && styles.spacing]}>
              <AppText style={[s.body, !at && styles.future, current && s.link]}>
                {statusLabels[status]}
              </AppText>
              {at && <AppText style={s.caption}>{formatTime(at)}</AppText>}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center' },
  dot: {
    height: 28,
    width: 28,
    borderRadius: 14,
    backgroundColor: colors.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: { width: 2, flex: 1, minHeight: 14, backgroundColor: colors.border },
  filled: { backgroundColor: colors.brand },
  current: { borderColor: colors.sky, borderWidth: 3, backgroundColor: colors.brand },
  future: { color: colors.muted },
  label: { paddingTop: 4 },
  spacing: { paddingBottom: 12 },
});

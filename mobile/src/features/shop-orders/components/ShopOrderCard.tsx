import { StyleSheet, View } from 'react-native';
import { formatTime, formatVnd } from '../../../shared/format';
import { paymentMethodLabels, paymentStatusLabels, statusLabels } from '../../../shared/orderTerms';
import { colors, radius, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import type { ShopOrder } from '../model';

export function ShopOrderCard({ order, onPress }: { order: ShopOrder; onPress?: () => void }) {
  const rejectedReason = order.status === 'REJECTED' ? order.history.at(-1)?.reason : undefined;
  return (
    <Card
      style={s.content}
      onPress={onPress}
      accessibilityLabel={onPress ? `Đơn ${order.code}` : undefined}
    >
      <View style={s.row}>
        <View style={s.main}>
          <AppText variant="section">#{order.code}</AppText>
          <AppText variant="caption" color={colors.muted}>
            {formatTime(order.createdAt)}
          </AppText>
        </View>
        <View style={s.status}>
          <AppText variant="captionStrong" color={colors.brand}>
            {statusLabels[order.status]}
          </AppText>
        </View>
      </View>
      <View style={s.items}>
        {order.items.map((line) => (
          <View key={line.dishId}>
            <AppText variant="bodyStrong">
              {line.quantity} × {line.name}
            </AppText>
            {line.note && (
              <AppText variant="captionStrong" color={colors.warning} style={s.note}>
                {line.note}
              </AppText>
            )}
          </View>
        ))}
      </View>
      {order.note && (
        <AppText variant="bodyStrong" color={colors.warning} style={s.note}>
          Ghi chú đơn · {order.note}
        </AppText>
      )}
      <View>
        <AppText>
          {order.customer.name} · {order.customer.phone}
        </AppText>
        <AppText color={colors.muted}>{order.pickupPoint.name}</AppText>
      </View>
      {order.etaAt && (
        <AppText variant="bodyStrong" color={colors.brand}>
          Giao dự kiến · {formatTime(order.etaAt)}
        </AppText>
      )}
      {rejectedReason && <AppText color={colors.danger}>Lý do từ chối · {rejectedReason}</AppText>}
      <View style={s.total}>
        <View style={s.main}>
          <AppText variant="captionStrong" color={colors.muted}>
            {paymentMethodLabels[order.paymentMethod]}
          </AppText>
          <AppText
            variant="caption"
            color={order.paymentStatus === 'PAID' ? colors.success : colors.muted}
          >
            {paymentStatusLabels[order.paymentStatus]}
          </AppText>
        </View>
        <AppText variant="section" color={colors.brand}>
          {formatVnd(order.total)}
        </AppText>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  content: { gap: space.md, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  main: { flex: 1 },
  status: { borderRadius: radius.pill, backgroundColor: colors.cream, padding: space.sm },
  items: { gap: space.xs },
  note: {
    alignSelf: 'flex-start',
    backgroundColor: colors.cream,
    borderRadius: radius.chip,
    padding: space.sm,
  },
  total: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.sm,
  },
});

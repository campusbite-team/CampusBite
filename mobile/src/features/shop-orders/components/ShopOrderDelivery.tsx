import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { formatTime } from '../../../shared/format';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import {
  nextDeliveryStatus,
  type DeliveryStatus,
  type OrderAction,
  type ShopOrder,
} from '../model';

const actionLabel: Record<DeliveryStatus, string> = {
  DELIVERING: 'Bắt đầu giao',
  ARRIVED: 'Đã tới điểm nhận',
  COMPLETED: 'Hoàn tất đơn',
};

type Props = {
  order: ShopOrder;
  disabled: boolean;
  saving?: OrderAction['status'];
  onAdvance: (status: DeliveryStatus) => void;
  onBackToList: () => void;
};

export function ShopOrderDelivery({ order, disabled, saving, onAdvance, onBackToList }: Props) {
  const [dialFailed, setDialFailed] = useState(false);
  const next = nextDeliveryStatus(order);
  const arrived = order.status === 'ARRIVED';

  async function openDialer() {
    setDialFailed(false);
    try {
      await Linking.openURL(`tel:${order.customer.phone}`);
    } catch {
      setDialFailed(true);
    }
  }

  if (order.status === 'COMPLETED') {
    return (
      <Card style={s.actions} accessibilityLiveRegion="polite">
        <AppText variant="section" color={colors.success} accessibilityRole="header">
          Đã giao thành công
        </AppText>
        <AppText color={colors.muted}>
          Hoàn tất lúc {formatTime(order.history.at(-1)?.at ?? order.updatedAt)}
        </AppText>
        <Button label="Về danh sách đơn" variant="secondary" onPress={onBackToList} />
      </Card>
    );
  }

  if (!next && !arrived) return null;

  return (
    <Card style={s.actions}>
      {arrived && (
        <>
          <Button label="Gọi khách" variant="secondary" onPress={() => void openDialer()} />
          {dialFailed && (
            <AppText accessibilityLiveRegion="polite" color={colors.warning}>
              Không mở được trình gọi điện. Số của khách là {order.customer.phone}.
            </AppText>
          )}
          {!next && (
            <AppText color={colors.warning}>
              Chờ xác nhận thanh toán QR trước khi hoàn tất đơn.
            </AppText>
          )}
        </>
      )}
      {next && (
        <Button
          label={actionLabel[next]}
          disabled={disabled}
          loading={saving === next}
          onPress={() => onAdvance(next)}
        />
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  actions: { gap: space.sm, padding: space.lg },
});

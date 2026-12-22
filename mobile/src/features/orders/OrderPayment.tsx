import { useQuery } from '@tanstack/react-query';
import { setStringAsync } from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { classifyError } from '../../shared/api/errors';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { StateView } from '../../shared/ui/StateView';
import { getQrPayment } from '../payments/api';
import { canReportPayment } from '../payments/model';
import { PaymentDialog } from '../payments/PaymentDialog';
import { usePaymentAction } from '../payments/usePaymentAction';
import { reportOrderPayment } from './api';
import { payments, vnd, type Order } from './model';
import { s } from './ui';

export function OrderPayment({
  order,
  userId,
  stale,
  refresh,
}: {
  order: Order;
  userId: string;
  stale: boolean;
  refresh: () => Promise<boolean>;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const action = usePaymentAction(refresh);
  const allowed = canReportPayment(order);
  const isQr = order.paymentMethod === 'QR';
  const close = () => setDialogOpen(false);

  if (dialogOpen && !allowed) setDialogOpen(false);

  return (
    <Card style={s.card}>
      <AppText style={s.name}>Thanh toán</AppText>
      <AppText style={s.body}>{isQr ? 'Chuyển khoản QR' : 'Tiền mặt khi nhận món'}</AppText>
      <View accessibilityLiveRegion="polite">
        <AppText
          variant="bodyStrong"
          color={order.paymentStatus === 'PAID' ? colors.success : colors.brand}
        >
          {isQr && order.paymentStatus === 'REPORTED'
            ? 'Đang kiểm tra thanh toán'
            : payments[order.paymentStatus]}
        </AppText>
      </View>
      {isQr && order.status === 'PENDING' && (
        <AppText color={colors.muted}>Mã QR sẽ mở sau khi quán nhận đơn.</AppText>
      )}
      {order.paymentRejectionReason && (
        <AppText color={colors.warning}>
          Lý do từ chối đối soát: {order.paymentRejectionReason}
        </AppText>
      )}
      {action.message && <AppText accessibilityRole="alert">{action.message}</AppText>}
      {action.needsRefresh && (
        <Button
          label="Tải lại trạng thái thanh toán"
          variant="secondary"
          disabled={!action.online}
          loading={action.busy}
          onPress={() => void action.reload()}
        />
      )}
      {allowed && (
        <Button
          label="Xem mã QR"
          disabled={stale || !action.online || action.busy || action.needsRefresh}
          onPress={() => setDialogOpen(true)}
        />
      )}
      {allowed && dialogOpen && (
        <QrDialog
          userId={userId}
          order={order}
          busy={action.busy}
          disabled={stale || !action.online || action.needsRefresh}
          onClose={close}
          onReport={() =>
            void action
              .send((isCurrent) => reportOrderPayment(userId, order, isCurrent))
              .finally(close)
          }
        />
      )}
    </Card>
  );
}

function QrDialog({
  userId,
  order,
  busy,
  disabled,
  onClose,
  onReport,
}: {
  userId: string;
  order: Order;
  busy: boolean;
  disabled: boolean;
  onClose: () => void;
  onReport: () => void;
}) {
  const { width } = useWindowDimensions();
  const query = useQuery({
    queryKey: ['orders', userId, 'qr-payment', order.id],
    queryFn: ({ signal }) => getQrPayment(order, signal),
    gcTime: 0,
  });
  const [copyStatus, setCopyStatus] = useState<string>();
  const payment = query.isSuccess ? query.data : undefined;
  const qrSize = Math.min(200, width - space.screen * 2);

  async function copyReference(reference: string) {
    try {
      setCopyStatus(
        (await setStringAsync(reference))
          ? 'Đã sao chép nội dung.'
          : 'Chạm giữ để sao chép nội dung.',
      );
    } catch {
      setCopyStatus('Chạm giữ để sao chép nội dung.');
    }
  }

  return (
    <PaymentDialog title="Thanh toán QR" busy={busy} onClose={onClose}>
      <AppText color={colors.warning}>Mã QR thử nghiệm. Không chuyển tiền thật.</AppText>
      {query.fetchStatus === 'paused' || query.isError ? (
        <StateView
          state="failure"
          failure={
            query.fetchStatus === 'paused' ? { kind: 'offline' } : classifyError(query.error)
          }
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : !payment ? (
        <StateView state="loading" label="Đang tải mã QR" />
      ) : (
        <>
          <View
            style={styles.qr}
            accessible
            accessibilityRole="image"
            accessibilityLabel="Mã QR thử nghiệm"
          >
            <QRCode
              value={payment.qrPayload}
              size={qrSize - space.lg * 2}
              quietZone={space.lg}
              color={colors.ink}
              backgroundColor={colors.card}
            />
          </View>
          <View style={s.line}>
            <AppText color={colors.muted}>Bên nhận thử</AppText>
            <AppText variant="section">{order.restaurantName}</AppText>
            <AppText color={colors.muted}>Số tiền</AppText>
            <AppText variant="title" color={colors.brand}>
              {vnd(payment.amount)}
            </AppText>
            <AppText color={colors.muted}>Nội dung chuyển khoản</AppText>
            <AppText variant="bodyStrong" selectable>
              {payment.reference}
            </AppText>
          </View>
          <Button
            label="Sao chép nội dung"
            variant="secondary"
            onPress={() => void copyReference(payment.reference)}
          />
          {copyStatus && <AppText accessibilityLiveRegion="polite">{copyStatus}</AppText>}
          {disabled && !busy && (
            <AppText color={colors.muted}>Cần cập nhật đơn để báo đã chuyển.</AppText>
          )}
          <Button label="Đã chuyển" disabled={disabled} loading={busy} onPress={onReport} />
        </>
      )}
    </PaymentDialog>
  );
}

const styles = StyleSheet.create({ qr: { alignSelf: 'center' } });

import { useQuery } from '@tanstack/react-query';
import { setStringAsync } from 'expo-clipboard';
import { useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import type Svg from 'react-native-svg';
import { classifyError } from '../../shared/api/errors';
import { formatVnd } from '../../shared/format';
import { paymentMethodLabels, paymentStatusLabels } from '../../shared/orderTerms';
import { colors, radius, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { DialogSheet } from '../../shared/ui/DialogSheet';
import { Icon } from '../../shared/ui/Icon';
import { StateView } from '../../shared/ui/StateView';
import { showToast } from '../../shared/ui/Toast';
import { getQrPayment } from '../payments/api';
import { canReportPayment } from '../payments/model';
import { usePaymentAction } from '../payments/usePaymentAction';
import { reportOrderPayment } from './api';
import type { Order } from './model';
import { exportOrderQr, type QrExportAction } from './qr-image';
import { s } from './ui';

export function OrderPayment({
  order,
  userId,
  stale,
  refresh,
  children,
}: {
  order: Order;
  userId: string;
  stale: boolean;
  refresh: () => Promise<boolean>;
  children: ReactNode;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const action = usePaymentAction(refresh);
  const allowed = canReportPayment(order);
  const isQr = order.paymentMethod === 'QR';
  const close = () => setDialogOpen(false);

  if (dialogOpen && !allowed) setDialogOpen(false);

  const card = (
    <Card tone={allowed ? 'cream' : undefined} style={s.card}>
      {allowed ? (
        <View style={s.row} accessibilityLiveRegion="polite">
          <AppText style={s.name}>Chưa thanh toán</AppText>
          <AppText style={s.title}>{formatVnd(order.total)}</AppText>
        </View>
      ) : (
        <>
          <AppText style={s.name}>Thanh toán</AppText>
          <AppText style={s.body}>{paymentMethodLabels[order.paymentMethod]}</AppText>
          <View accessibilityLiveRegion="polite">
            <AppText
              variant="bodyStrong"
              color={order.paymentStatus === 'PAID' ? colors.success : colors.brand}
            >
              {paymentStatusLabels[order.paymentStatus]}
            </AppText>
          </View>
        </>
      )}
      {isQr && order.status === 'PENDING' && (
        <AppText color={colors.muted}>Mã QR sẽ mở sau khi quán nhận đơn.</AppText>
      )}
      {order.paymentRejectionReason && (
        <AppText color={colors.warning}>
          Quán chưa nhận được tiền. Lý do: {order.paymentRejectionReason}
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
    </Card>
  );
  return (
    <>
      {/* Mount the card in its new position so Android does not reuse clipped native views. */}
      {allowed && card}
      {children}
      {!allowed && card}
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
    </>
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
  const svg = useRef<Svg>(null);
  const exporting = useRef(false);
  const [exportAction, setExportAction] = useState<QrExportAction>();
  const payment = query.isSuccess ? query.data : undefined;
  const qrSize = Math.min(188, width - space.screen * 4);
  const canExport = Platform.OS === 'android' || Platform.OS === 'ios';

  async function copyValue(value: string, field: 'số tiền' | 'nội dung') {
    const fallback = `Chạm giữ để sao chép ${field}.`;
    try {
      const ok = await setStringAsync(value);
      showToast({ message: ok ? `Đã sao chép ${field}.` : fallback });
    } catch {
      showToast({ message: fallback });
    }
  }

  async function exportImage(action: QrExportAction) {
    const image = svg.current;
    if (!image || exporting.current || busy) return;
    exporting.current = true;
    setExportAction(action);
    try {
      const exported = await exportOrderQr(image, action, () => svg.current === image);
      if (exported && action === 'save') {
        showToast({ message: 'Đã lưu ảnh QR vào thư viện.' });
      }
    } catch {
      showToast({
        message:
          action === 'save'
            ? 'Không lưu được ảnh QR. Bạn có thể chia sẻ ảnh hoặc sao chép thông tin.'
            : 'Không chia sẻ được ảnh QR. Bạn có thể thử lưu ảnh hoặc sao chép thông tin.',
      });
    } finally {
      exporting.current = false;
      setExportAction(undefined);
    }
  }

  return (
    <DialogSheet
      title="Thanh toán QR"
      busy={busy || !!exportAction}
      showCloseButton={false}
      onClose={onClose}
    >
      <AppText variant="caption" color={colors.warning}>
        Mã QR thử nghiệm · Không chuyển tiền thật.
      </AppText>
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
          <View style={styles.qrCard}>
            <View
              style={styles.qr}
              accessible
              accessibilityRole="image"
              accessibilityLabel="Mã QR thử nghiệm"
            >
              <QRCode
                getRef={(node: Svg | null) => {
                  svg.current = node;
                }}
                value={payment.qrPayload}
                size={qrSize - space.lg * 2}
                quietZone={space.md}
                color={colors.ink}
                backgroundColor={colors.card}
              />
            </View>
            {canExport && (
              <View style={styles.qrActions}>
                <Button
                  label="Lưu ảnh"
                  icon="download"
                  size="sm"
                  variant="secondary"
                  style={s.grow}
                  disabled={busy || !!exportAction}
                  loading={exportAction === 'save'}
                  onPress={() => void exportImage('save')}
                />
                <Button
                  label="Chia sẻ"
                  icon="share"
                  size="sm"
                  variant="secondary"
                  style={s.grow}
                  disabled={busy || !!exportAction}
                  loading={exportAction === 'share'}
                  onPress={() => void exportImage('share')}
                />
              </View>
            )}
          </View>

          <Card style={styles.infoCard}>
            <View style={styles.infoRow}>
              <AppText variant="caption" color={colors.muted}>
                Bên nhận thử
              </AppText>
              <AppText variant="bodyStrong">{order.restaurantName}</AppText>
            </View>
            <View style={styles.hairline} />
            <View style={styles.copyRow}>
              <View style={s.flex}>
                <AppText variant="caption" color={colors.muted}>
                  Số tiền
                </AppText>
                <AppText variant="title" color={colors.brand} selectable>
                  {formatVnd(payment.amount)}
                </AppText>
              </View>
              <CopyButton
                label="Sao chép số tiền"
                onPress={() => void copyValue(String(payment.amount), 'số tiền')}
              />
            </View>
            <View style={styles.hairline} />
            <View style={styles.copyRow}>
              <View style={s.flex}>
                <AppText variant="caption" color={colors.muted}>
                  Nội dung chuyển khoản
                </AppText>
                <AppText variant="bodyStrong" selectable>
                  {payment.reference}
                </AppText>
              </View>
              <CopyButton
                label="Sao chép nội dung"
                onPress={() => void copyValue(payment.reference, 'nội dung')}
              />
            </View>
          </Card>

          {disabled && !busy && (
            <AppText variant="caption" color={colors.muted}>
              Cần cập nhật đơn để báo đã chuyển.
            </AppText>
          )}
          <Button
            label="Tôi đã chuyển khoản"
            disabled={disabled || !!exportAction}
            loading={busy}
            onPress={() => {
              if (!exporting.current) onReport();
            }}
          />
        </>
      )}
    </DialogSheet>
  );
}

function CopyButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: colors.cream, borderless: true, radius: 22 }}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.copyBtn, pressed && styles.pressed]}
    >
      <Icon name="copy" size={18} color={colors.brand} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  qrCard: { alignItems: 'center', gap: space.md },
  qr: {
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.card,
    padding: space.xs,
  },
  qrActions: { flexDirection: 'row', gap: space.sm, width: '100%' },
  infoCard: { overflow: 'hidden' },
  infoRow: { padding: space.md, gap: 2 },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  copyBtn: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.chip,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
  pressed: { opacity: 0.7 },
});

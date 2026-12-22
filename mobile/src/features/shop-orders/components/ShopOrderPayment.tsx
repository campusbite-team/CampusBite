import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatVnd } from '../../../shared/format';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { TextField } from '../../../shared/ui/TextField';
import { colors, space } from '../../../shared/theme';
import type { Reconciliation } from '../../payments/api';
import { canReconcilePayment, paymentReason } from '../../payments/model';
import { PaymentDialog } from '../../payments/PaymentDialog';
import { usePaymentAction } from '../../payments/usePaymentAction';
import type { ShopOrderAccount } from '../api/orders';
import type { ShopOrder } from '../model';
import { reconcileShopPayment } from '../orderQueries';

export function ShopOrderPayment({
  account,
  order,
  blocked,
  refresh,
}: {
  account: ShopOrderAccount;
  order: ShopOrder;
  blocked: boolean;
  refresh: () => Promise<boolean>;
}) {
  const action = usePaymentAction(refresh);
  const [dialogVersion, setDialogVersion] = useState<number>();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const allowed = canReconcilePayment(order);
  const disabled = blocked || !action.online || action.busy || action.needsRefresh;
  const changed = dialogVersion !== order.version;
  const reasonResult = paymentReason.safeParse(reason);

  function open() {
    setReason('');
    setRejecting(false);
    setDialogVersion(order.version);
  }

  function submit(reconciliation: Reconciliation) {
    if (disabled || changed) return;
    void action
      .send((isCurrent) => reconcileShopPayment(account, order, reconciliation, isCurrent))
      .finally(() => setDialogVersion(undefined));
  }

  if (!allowed && !action.message) return null;

  return (
    <Card style={s.card}>
      <AppText variant="section">Đối soát QR</AppText>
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
        <>
          <AppText color={colors.muted}>
            Sinh viên đã báo chuyển. Kiểm tra mã và số tiền trước khi xác nhận.
          </AppText>
          <Button label="Mở đối soát QR" variant="secondary" disabled={disabled} onPress={open} />
        </>
      )}
      {allowed && dialogVersion !== undefined && (
        <PaymentDialog
          title="Đối soát QR"
          busy={action.busy}
          onClose={() => setDialogVersion(undefined)}
        >
          <View style={s.summary}>
            <AppText color={colors.muted}>Mã đối chiếu</AppText>
            <AppText variant="section" selectable>
              {order.code}
            </AppText>
            <AppText color={colors.muted}>Số tiền</AppText>
            <AppText variant="title" color={colors.brand}>
              {formatVnd(order.total)}
            </AppText>
          </View>
          {changed && (
            <AppText accessibilityRole="alert">Đơn vừa thay đổi. Hãy mở lại để đối chiếu.</AppText>
          )}
          {rejecting ? (
            <>
              <TextField
                label="Lý do từ chối đối soát"
                value={reason}
                onChangeText={setReason}
                editable={!disabled && !changed}
                multiline
                error={reason && !reasonResult.success ? 'Nhập từ 1 đến 200 ký tự.' : undefined}
              />
              <Button
                label="Xác nhận từ chối đối soát"
                variant="danger"
                disabled={disabled || changed || !reasonResult.success}
                loading={action.busy}
                onPress={() => {
                  if (reasonResult.success) submit({ kind: 'reject', reason: reasonResult.data });
                }}
              />
            </>
          ) : (
            <>
              <AppText color={colors.muted}>
                Chỉ xác nhận khi mã và số tiền của giao dịch thử đều khớp.
              </AppText>
              <Button
                label="Xác nhận đã nhận tiền"
                disabled={disabled || changed}
                loading={action.busy}
                onPress={() => submit({ kind: 'confirm' })}
              />
              <Button
                label="Từ chối đối soát"
                variant="secondary"
                disabled={disabled || changed}
                onPress={() => setRejecting(true)}
              />
            </>
          )}
        </PaymentDialog>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  summary: { gap: space.sm, padding: space.lg, backgroundColor: colors.card },
});

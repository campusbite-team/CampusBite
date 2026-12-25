import { zodResolver } from '@hookform/resolvers/zod';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { formatTime } from '../../../shared/format';
import { colors, shadows, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { DialogSheet } from '../../../shared/ui/DialogSheet';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import type { ShopOrderAccount } from '../api/orders';
import { OrderChoice } from '../components/OrderChoice';
import { ShopOrderAccess } from '../components/ShopOrderAccess';
import { ShopOrderCard } from '../components/ShopOrderCard';
import { ShopOrderPayment } from '../components/ShopOrderPayment';
import {
  canApplyOrderAction,
  etaMinutes,
  etaOptions,
  nextDeliveryStatus,
  rejectReason,
  rejectReasons,
  type DeliveryStatus,
  type OrderAction,
  type ShopOrder,
} from '../model';
import { applyOrderToCache, shopOrderKeys } from '../orderCache';
import { useAdvanceShopOrder, useShopOrder } from '../orderQueries';

const orderForm = z.object({ eta: etaMinutes.optional(), reason: rejectReason.optional() });
const dialogTitles = {
  ARRIVED: 'Xác nhận đã tới điểm nhận',
  COMPLETED: 'Xác nhận bàn giao',
  REJECTED: 'Từ chối đơn',
};
const deliveryLabel: Record<DeliveryStatus, string> = {
  DELIVERING: 'Bắt đầu giao',
  ARRIVED: 'Đã tới điểm nhận',
  COMPLETED: 'Hoàn tất đơn',
};

export default function ShopOrderScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const orderId = z.uuid().safeParse(id);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/shop/orders');
  }

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Chi tiết đơn" onBack={back} />
      {orderId.success ? (
        <ShopOrderAccess>
          {(account) => (
            <OrderDetails
              key={`${account.userId}:${orderId.data}`}
              account={account}
              id={orderId.data}
            />
          )}
        </ShopOrderAccess>
      ) : (
        <View style={s.content}>
          <StateView state="empty" icon="orders" title="Mã đơn không hợp lệ" />
        </View>
      )}
    </Screen>
  );
}

function OrderDetails({ account, id }: { account: ShopOrderAccount; id: string }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const client = useQueryClient();
  const query = useShopOrder(account, id);
  const mutation = useAdvanceShopOrder(account, id);
  const online = useIsOnline();
  const sending = useRef(false);
  const [dialog, setDialog] = useState<keyof typeof dialogTitles>();
  const [mustRefresh, setMustRefresh] = useState(false);
  const [warning, setWarning] = useState<string>();
  const [saving, setSaving] = useState<OrderAction['status']>();
  const [dialFailed, setDialFailed] = useState(false);
  const { control, setValue, handleSubmit } = useForm<z.infer<typeof orderForm>>({
    resolver: zodResolver(orderForm),
  });
  const { eta, reason } = useWatch({ control });
  const detailKey = shopOrderKeys.detail(account, id);
  const failure = query.error ? classifyError(query.error) : undefined;
  const actionsBlocked = !!saving || mustRefresh || !online || !!failure;
  const disabled = actionsBlocked || query.isFetching;

  async function refresh(checkNetwork = true) {
    if (checkNetwork && !(await recheckNetwork())) return;
    const result = await query.refetch();
    if (result.isSuccess && client.getQueryData(detailKey)) {
      applyOrderToCache(client, account, result.data);
      setMustRefresh(false);
    }
  }

  async function submit(action: OrderAction) {
    const latest = client.getQueryData<ShopOrder>(detailKey);
    if (sending.current || disabled || !latest || !canApplyOrderAction(latest, action)) return;
    sending.current = true;
    setSaving(action.status);
    setWarning(undefined);
    try {
      await mutation.mutateAsync(action);
    } catch (error) {
      const problem = classifyError(error);
      const conflict = problem.code === 'INVALID_TRANSITION' || problem.status === 409;
      setMustRefresh(true);
      setWarning(
        conflict
          ? 'Trạng thái đơn đã thay đổi. Vui lòng kiểm tra thông tin mới nhất.'
          : 'Chưa xác nhận được thao tác. Kiểm tra lại trạng thái đơn trước khi thử lại.',
      );
      setDialog(undefined);
      setSaving(undefined);
      if (onlineManager.isOnline()) await refresh(false);
    } finally {
      setDialog(undefined);
      setSaving(undefined);
      sending.current = false;
    }
  }

  async function openDialer(phone: string) {
    setDialFailed(false);
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      setDialFailed(true);
    }
  }

  if (failure?.status === 404) {
    return (
      <View style={s.content}>
        <StateView state="empty" icon="orders" title="Đơn hàng không còn khả dụng" />
      </View>
    );
  }

  if (failure?.kind === 'auth' || !query.data) {
    const issue = failure ?? (query.fetchStatus === 'paused' ? { kind: 'offline' as const } : null);
    return (
      <View style={s.content}>
        {issue ? (
          <StateView
            state="failure"
            failure={issue}
            onRetry={() => void refresh()}
            retrying={query.isRefetching}
          />
        ) : (
          <StateView state="loading" label="Đang tải chi tiết đơn" />
        )}
      </View>
    );
  }

  const order = query.data;
  const nextStatus = nextDeliveryStatus(order);
  const arrived = order.status === 'ARRIVED';
  const isPending = order.status === 'PENDING';
  const hasStickyActions = isPending || !!nextStatus || arrived;
  const confirmArrival = dialog === 'ARRIVED' && nextStatus === 'ARRIVED';
  const confirmComplete = dialog === 'COMPLETED' && nextStatus === 'COMPLETED';
  const confirmReject = dialog === 'REJECTED' && isPending;

  return (
    <>
      <ScrollView
        contentContainerStyle={[
          s.content,
          !hasStickyActions && { paddingBottom: Math.max(bottom, space.xl) },
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void refresh()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
      >
        {warning && (
          <View accessibilityLiveRegion="polite">
            <NoticeCard
              title={warning}
              detail={mustRefresh ? 'Chạm để tải lại đơn.' : 'Trạng thái đã được tải lại.'}
              onPress={mustRefresh ? () => void refresh() : undefined}
            />
          </View>
        )}
        {failure && !mustRefresh && (
          <NoticeCard
            title="Chưa tải được chi tiết mới nhất"
            detail="Chạm để tải lại đơn."
            onPress={() => void refresh()}
          />
        )}
        {!online && (
          <NoticeCard
            title="Chưa có kết nối mạng"
            detail="Thử kết nối lại để cập nhật đơn."
            icon="offline"
            onPress={() => void refresh()}
          />
        )}
        <ShopOrderCard order={order} />
        {order.paymentMethod === 'QR' && (
          <ShopOrderPayment
            account={account}
            order={order}
            blocked={actionsBlocked}
            refresh={async () => (await query.refetch()).isSuccess}
          />
        )}
        {order.status === 'COMPLETED' && (
          <Card style={s.doneCard} accessibilityLiveRegion="polite">
            <AppText variant="section" color={colors.success} accessibilityRole="header">
              Đã giao thành công
            </AppText>
            <AppText color={colors.muted}>
              Hoàn tất lúc {formatTime(order.history.at(-1)?.at ?? order.updatedAt)}
            </AppText>
            <Button
              label="Về danh sách đơn"
              variant="secondary"
              onPress={() => router.dismissTo('/shop/orders')}
            />
          </Card>
        )}
      </ScrollView>

      {hasStickyActions && (
        <View style={[s.stickyBar, { paddingBottom: Math.max(bottom, space.md) }]}>
          {isPending ? (
            <>
              <View style={s.etaHeader}>
                <AppText variant="bodyStrong">Thời gian chuẩn bị</AppText>
                <AppText variant="caption" color={colors.muted}>
                  Chọn số phút để nhận đơn
                </AppText>
              </View>
              <View style={s.choices}>
                {etaOptions.map((minutes) => (
                  <OrderChoice
                    key={minutes}
                    pill
                    label={`${minutes} phút`}
                    selected={eta === minutes}
                    disabled={disabled}
                    onPress={() => setValue('eta', minutes)}
                  />
                ))}
              </View>
              <View style={s.actionRow}>
                <Button
                  label="Từ chối"
                  variant="danger"
                  disabled={disabled}
                  onPress={() => setDialog('REJECTED')}
                />
                <Button
                  label="Nhận đơn"
                  disabled={disabled || eta === undefined}
                  loading={saving === 'PREPARING'}
                  style={s.flex}
                  onPress={() =>
                    void handleSubmit(({ eta }) => {
                      if (eta !== undefined)
                        return submit({ status: 'PREPARING', etaMinutes: eta });
                    })()
                  }
                />
              </View>
            </>
          ) : (
            <>
              {arrived && !nextStatus && (
                <AppText variant="captionStrong" color={colors.warning}>
                  Chờ xác nhận thanh toán QR trước khi hoàn tất đơn.
                </AppText>
              )}
              {arrived && dialFailed && (
                <AppText variant="caption" accessibilityLiveRegion="polite" color={colors.warning}>
                  Không mở được trình gọi điện. Số khách: {order.customer.phone}
                </AppText>
              )}
              <View style={s.actionRow}>
                {arrived && (
                  <Button
                    label="Gọi khách"
                    icon="phone"
                    variant="secondary"
                    onPress={() => void openDialer(order.customer.phone)}
                  />
                )}
                {nextStatus && (
                  <Button
                    label={deliveryLabel[nextStatus]}
                    disabled={disabled}
                    loading={saving === nextStatus}
                    style={s.flex}
                    onPress={() => {
                      if (nextStatus === 'DELIVERING') void submit({ status: 'DELIVERING' });
                      else setDialog(nextStatus);
                    }}
                  />
                )}
              </View>
            </>
          )}
        </View>
      )}

      {dialog && (confirmArrival || confirmComplete || confirmReject) && (
        <DialogSheet
          title={dialogTitles[dialog]}
          busy={!!saving}
          onClose={() => setDialog(undefined)}
        >
          {confirmArrival && (
            <>
              <AppText color={colors.muted}>Bạn đã tới {order.pickupPoint.name}?</AppText>
              <Button
                label="Xác nhận đã tới"
                disabled={disabled}
                loading={saving === 'ARRIVED'}
                onPress={() => void submit({ status: 'ARRIVED' })}
              />
            </>
          )}
          {confirmComplete && (
            <>
              <AppText color={colors.muted}>
                {order.paymentMethod === 'COD'
                  ? 'Bạn đã bàn giao đơn và thu đủ tiền mặt?'
                  : 'Bạn đã bàn giao đơn và kiểm tra khoản thanh toán QR?'}
              </AppText>
              <Button
                label="Xác nhận hoàn tất"
                disabled={disabled}
                loading={saving === 'COMPLETED'}
                onPress={() => void submit({ status: 'COMPLETED' })}
              />
            </>
          )}
          {confirmReject && (
            <>
              <AppText color={colors.muted}>Chọn lý do để gửi cho sinh viên.</AppText>
              <View style={s.choices}>
                {rejectReasons.map((option) => (
                  <OrderChoice
                    key={option}
                    pill
                    label={option}
                    disabled={disabled}
                    selected={reason === option}
                    onPress={() => setValue('reason', option)}
                  />
                ))}
              </View>
              <Button
                label="Xác nhận từ chối"
                disabled={disabled || reason === undefined}
                loading={saving === 'REJECTED'}
                onPress={() =>
                  void handleSubmit(({ reason }) => {
                    if (reason !== undefined) return submit({ status: 'REJECTED', reason });
                  })()
                }
              />
            </>
          )}
        </DialogSheet>
      )}
    </>
  );
}

const s = StyleSheet.create({
  content: { gap: space.md, padding: space.screen, paddingTop: space.xs },
  doneCard: { gap: space.sm, padding: space.lg },
  stickyBar: {
    gap: space.sm,
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadows.bar,
  },
  etaHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  actionRow: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});

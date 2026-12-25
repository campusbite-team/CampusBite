import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, requireApiUrl } from '../../shared/api/client';
import { formatTime, formatVnd } from '../../shared/format';
import { statusLabels } from '../../shared/orderTerms';
import { colors, radius, shadows, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { DialogSheet } from '../../shared/ui/DialogSheet';
import { Icon } from '../../shared/ui/Icon';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { showToast } from '../../shared/ui/Toast';
import { confirmAction } from '../../shared/ui/dialog';
import { MAX_LINES, useCart } from '../../stores/cart';
import { PushPrompt } from '../notifications/PushPrompt';
import { menu, restaurant } from '../restaurants/model';
import { OrderPayment } from './OrderPayment';
import OrderTracking from './OrderTracking';
import { cancelOrder, isMissingOrder, isTransitionConflict, orderDetail } from './api';
import { detailLabels, groupOf, type Order } from './model';
import { dialUrl } from './tracking';
import { Feedback, s } from './ui';

const campusMap = require('../../../assets/images/campus-map.png');

export default function OrderScreen({ id, userId }: { id: string; userId: string }) {
  const focused = useIsFocused();
  const { bottom } = useSafeAreaInsets();
  const query = useQuery({ ...orderDetail(userId, id), enabled: focused });
  const order = query.data;
  const missing = isMissingOrder(query.error);
  const refresh = () => void query.refetch();
  const stale = query.isError || query.isPaused;
  const [pulled, setPulled] = useState(false);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [dialFailed, setDialFailed] = useState(false);
  const [reordering, setReordering] = useState(false);
  const cancelSubmitting = useRef(false);
  const cancel = useMutation({
    mutationFn: () => cancelOrder(userId, id),
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    onSettled: () => {
      cancelSubmitting.current = false;
    },
  });

  const pull = () => {
    setPulled(true);
    void query.refetch().finally(() => setPulled(false));
  };

  async function handleReorder(target: Order) {
    if (reordering) return;
    setReordering(true);
    try {
      requireApiUrl();
      const [shopRes, menuRes] = await Promise.all([
        api.get<unknown>(`/restaurants/${target.restaurantId}`),
        api.get<unknown>(`/restaurants/${target.restaurantId}/dishes`),
      ]);
      const shopData = restaurant.parse(shopRes.data);
      if (!shopData.isOpen) {
        showToast({ message: `${shopData.name} hiện đang tạm đóng.` });
        return;
      }
      const dishes = menu.parse(menuRes.data);
      const available = target.items
        .map((line) => ({
          line,
          dish: dishes.find((d) => d.id === line.dishId && !d.isHidden && d.isAvailable),
        }))
        .filter(
          (pair): pair is { line: Order['items'][number]; dish: NonNullable<typeof pair.dish> } =>
            !!pair.dish,
        )
        .slice(0, MAX_LINES);

      if (available.length === 0) {
        showToast({ message: 'Các món trong đơn này hiện đều tạm hết.' });
        return;
      }

      const cartState = useCart.getState();
      if (cartState.lines.length > 0 && cartState.shop?.id !== shopData.id) {
        const agreed = await confirmAction({
          title: 'Bắt đầu giỏ mới?',
          message: `Giỏ đang có món của ${cartState.shop?.name ?? 'quán khác'}. Đặt lại đơn này sẽ thay thế giỏ cũ.`,
          confirm: 'Thay thế giỏ cũ',
          cancel: 'Giữ giỏ cũ',
        });
        if (!agreed) return;
      }

      const shopInfo = { id: shopData.id, name: shopData.name, isOpen: shopData.isOpen };
      available.forEach(({ line, dish }, index) => {
        useCart.getState().add(
          {
            shop: shopInfo,
            dish,
            quantity: line.quantity,
            note: line.note,
            mode: 'set',
          },
          index === 0 ? { replace: true } : undefined,
        );
      });

      if (available.length < target.items.length) {
        showToast({
          message: `Đã thêm ${available.length}/${target.items.length} món còn phục vụ vào giỏ.`,
        });
      } else {
        showToast({ message: 'Đã thêm món từ đơn cũ vào giỏ.' });
      }
      router.push('/cart');
    } catch {
      showToast({ message: 'Chưa thể tải lại thực đơn. Kiểm tra mạng rồi thử lại.' });
    } finally {
      setReordering(false);
    }
  }

  const pending = order?.status === 'PENDING';
  const callUrl = order ? dialUrl(order) : undefined;
  const closed = order ? groupOf(order.status) === 'closed' : false;
  const hasStickyBar = !!order && !missing && (pending || !!callUrl || closed);
  const cancelConflict = isTransitionConflict(cancel.error);

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title={order && !missing ? detailLabels(order.status).title : 'Đơn hàng'}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student/orders'))}
      />
      <ScrollView
        contentContainerStyle={[
          s.content,
          !hasStickyBar && { paddingBottom: Math.max(bottom, space.xl) },
        ]}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={pull} />}
      >
        {missing ? (
          <AppText style={s.body} accessibilityRole="alert">
            Không tìm thấy đơn hàng này.
          </AppText>
        ) : (
          <>
            <Feedback query={query} retry={refresh} />
            {order && (
              <>
                {cancel.isError && order.status !== 'CANCELLED' && (
                  <Card tone="cream" style={s.card}>
                    <AppText accessibilityRole="alert" color={colors.danger}>
                      {cancelConflict
                        ? 'Không thể hủy vì đơn đã chuyển trạng thái.'
                        : 'Chưa xác nhận được kết quả hủy. Kiểm tra lại trạng thái đơn trước khi thử lại.'}
                    </AppText>
                  </Card>
                )}
                {confirmingCancel && !pending && (
                  <Card tone="cream" style={s.card}>
                    <AppText accessibilityRole="alert" color={colors.warning}>
                      Đơn đã chuyển trạng thái nên không thể hủy.
                    </AppText>
                  </Card>
                )}
                {callUrl && dialFailed && (
                  <Card tone="cream" style={s.card}>
                    <AppText accessibilityRole="alert" color={colors.warning}>
                      Không mở được trình gọi điện. Số quán là {order.shopPhone}.
                    </AppText>
                  </Card>
                )}
                <OrderSummary
                  key={`${userId}:${order.id}`}
                  order={order}
                  userId={userId}
                  stale={stale}
                  refresh={async () => (await query.refetch({ cancelRefetch: false })).isSuccess}
                />
              </>
            )}
          </>
        )}
      </ScrollView>

      {hasStickyBar && order && (
        <View style={[local.stickyBar, { paddingBottom: Math.max(bottom, space.md) }]}>
          {pending && (
            <Button
              variant="danger"
              disabled={stale || cancel.isPending}
              loading={cancel.isPending}
              label={stale ? 'Cập nhật đơn trước khi hủy' : 'Hủy đơn'}
              onPress={() => {
                cancel.reset();
                setConfirmingCancel(true);
              }}
            />
          )}
          {callUrl && (
            <Button
              icon="phone"
              label="Gọi quán"
              onPress={() => {
                setDialFailed(false);
                void Linking.openURL(callUrl).catch(() => setDialFailed(true));
              }}
            />
          )}
          {closed && (
            <View style={local.closedRow}>
              {order.status === 'REJECTED' && (
                <Button
                  variant="secondary"
                  label="Chọn quán khác"
                  onPress={() => router.dismissTo('/student')}
                  style={s.flex}
                />
              )}
              <Button
                label="Đặt lại"
                loading={reordering}
                onPress={() => void handleReorder(order)}
                style={s.flex}
              />
            </View>
          )}
        </View>
      )}

      {order && pending && confirmingCancel && (
        <DialogSheet
          title={`Hủy đơn #${order.code}?`}
          closeLabel="Giữ đơn"
          onClose={() => setConfirmingCancel(false)}
        >
          <AppText color={colors.muted}>
            Bạn chỉ có thể hủy khi quán chưa nhận đơn. Sau khi hủy, bạn sẽ cần đặt lại nếu muốn mua
            các món này.
          </AppText>
          {stale ? (
            <AppText>Cần cập nhật lại đơn trước khi hủy.</AppText>
          ) : (
            <Button
              variant="danger"
              label="Xác nhận hủy"
              onPress={() => {
                if (cancelSubmitting.current) return;
                cancelSubmitting.current = true;
                setConfirmingCancel(false);
                cancel.mutate();
              }}
            />
          )}
        </DialogSheet>
      )}
    </Screen>
  );
}

/** Trạng thái, giờ dự kiến và lý do từ chối (nếu có). */
function OrderHeading({ order }: { order: Order }) {
  const { status, etaAt } = order;
  const reason = order.history[order.history.length - 1].reason;
  const arriving = status === 'PREPARING' || status === 'DELIVERING';
  return (
    <View style={{ gap: space.sm }}>
      <View accessibilityLiveRegion="polite">
        <AppText accessibilityRole="header" style={s.title}>
          {statusLabels[status]}
        </AppText>
        {arriving && etaAt && (
          <AppText variant="section">Dự kiến đến lúc {formatTime(etaAt)}</AppText>
        )}
        <AppText style={s.caption} selectable>
          Đơn #{order.code}
        </AppText>
      </View>
      {status === 'REJECTED' && reason && (
        <Card style={[s.card, { backgroundColor: colors.dangerSoft }]}>
          <AppText variant="section" color={colors.danger}>
            Lý do: {reason}
          </AppText>
        </Card>
      )}
    </View>
  );
}

/** Bản đồ khu vực Làng Đại học kèm điểm hẹn nhận món. */
function PickupMapCard({ order }: { order: Order }) {
  return (
    <Card style={local.mapCard}>
      <View style={local.mapFrame}>
        <Image source={campusMap} style={local.mapImage} resizeMode="cover" accessible={false} />
        <View style={local.pinOuter}>
          <View style={local.pinInner}>
            <Icon name="pin" size={16} color={colors.onBrand} />
          </View>
        </View>
        <View style={local.mapBadge}>
          <AppText variant="captionStrong" color={colors.ink} numberOfLines={1}>
            {order.pickupPoint.name}
          </AppText>
        </View>
      </View>
      <View style={local.mapFooter}>
        <AppText style={s.name}>{order.restaurantName}</AppText>
        <AppText style={s.caption}>Đặt lúc {formatTime(order.createdAt)}</AppText>
      </View>
    </Card>
  );
}

function OrderSummary({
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
  const active = groupOf(order.status) === 'active';
  const progress = <OrderTracking key="tracking" order={order} />;
  const summary = (
    <>
      <PickupMapCard order={order} />
      {active && (
        <PushPrompt
          userId={userId}
          benefit={
            order.paymentMethod === 'QR'
              ? 'Báo bạn khi quán nhận đơn, khi quán xác nhận tiền và khi món tới nơi.'
              : 'Báo bạn khi quán nhận đơn và khi món tới nơi.'
          }
        />
      )}
      {active && progress}
      <Card style={s.card}>
        <AppText style={s.name}>Chi tiết món</AppText>
        {order.items.map((line, index) => (
          <View key={index} style={[s.line, s.row]}>
            <View style={s.grow}>
              <AppText style={s.body}>{line.name}</AppText>
              <AppText style={s.caption}>
                {line.quantity} × {formatVnd(line.unitPrice)}
              </AppText>
              {line.note && <AppText style={s.caption}>{line.note}</AppText>}
            </View>
            <AppText style={s.body}>{formatVnd(line.quantity * line.unitPrice)}</AppText>
          </View>
        ))}
        {order.note && <AppText style={s.body}>Ghi chú: {order.note}</AppText>}
        <View style={s.line}>
          <View style={s.row}>
            <AppText style={s.body}>Tiền món</AppText>
            <AppText style={s.body}>{formatVnd(order.subtotal)}</AppText>
          </View>
          <View style={s.row}>
            <AppText style={s.body}>Phí giao</AppText>
            <AppText style={s.body}>{formatVnd(order.deliveryFee)}</AppText>
          </View>
        </View>
        <View style={[s.line, s.row]}>
          <AppText style={s.name}>Tổng tiền</AppText>
          <AppText style={s.title}>{formatVnd(order.total)}</AppText>
        </View>
      </Card>
    </>
  );
  return (
    <>
      <OrderHeading order={order} />
      <OrderPayment order={order} userId={userId} stale={stale} refresh={refresh}>
        {summary}
      </OrderPayment>
      {!active && progress}
    </>
  );
}

const local = StyleSheet.create({
  mapCard: { overflow: 'hidden' },
  mapFrame: { height: 136, position: 'relative', justifyContent: 'center', alignItems: 'center' },
  mapImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  pinOuter: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.fab,
  },
  pinInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapBadge: {
    position: 'absolute',
    left: space.md,
    bottom: space.sm + 2,
    maxWidth: '85%',
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.chip,
    backgroundColor: colors.card,
    ...shadows.card,
  },
  mapFooter: { padding: space.lg, gap: 2 },
  stickyBar: {
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadows.bar,
  },
  closedRow: { flexDirection: 'row', gap: space.sm },
});

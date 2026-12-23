import { useQuery } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { formatTime, formatVnd } from '../../shared/format';
import { statusLabels } from '../../shared/orderTerms';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { PushPrompt } from '../notifications/PushPrompt';
import { isMissingOrder, orderDetail } from './api';
import { detailLabels, groupOf, type Order } from './model';
import { Feedback, s } from './ui';
import { OrderPayment } from './OrderPayment';
import OrderTracking from './OrderTracking';

export default function OrderScreen({ id, userId }: { id: string; userId: string }) {
  const focused = useIsFocused();
  const query = useQuery({ ...orderDetail(userId, id), enabled: focused });
  const order = query.data;
  const missing = isMissingOrder(query.error);
  const refresh = () => void query.refetch();
  // Only a pull shows the spinner. The 10-second updates run quietly.
  const [pulled, setPulled] = useState(false);
  const pull = () => {
    setPulled(true);
    void query.refetch().finally(() => setPulled(false));
  };
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title={order && !missing ? detailLabels(order.status).title : 'Đơn hàng'}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student/orders'))}
      />
      <ScrollView
        contentContainerStyle={s.content}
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
              <OrderSummary
                key={`${userId}:${order.id}`}
                order={order}
                userId={userId}
                stale={query.isError || query.isPaused}
                refresh={async () => (await query.refetch({ cancelRefetch: false })).isSuccess}
              />
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

/** Trạng thái và giờ tới là thứ cần thấy trước; đơn không thành thì có lý do và đường đi tiếp. */
function OrderHeading({ order }: { order: Order }) {
  const { status, etaAt } = order;
  const reason = order.history[order.history.length - 1].reason;
  const arriving = status === 'PREPARING' || status === 'DELIVERING';
  const failed = status === 'REJECTED' || status === 'CANCELLED';
  return (
    <View style={{ gap: space.md }}>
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
      {failed && (
        <Button
          label={status === 'REJECTED' ? 'Chọn quán khác' : 'Về Khám phá'}
          onPress={() => router.dismissTo('/student')}
        />
      )}
    </View>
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
  const progress = <OrderTracking key="tracking" order={order} userId={userId} stale={stale} />;
  const summary = (
    <>
      <Card style={s.card}>
        <View>
          <AppText style={s.name}>{order.restaurantName}</AppText>
          <AppText style={s.caption}>Đặt lúc {formatTime(order.createdAt)}</AppText>
        </View>
        <View style={s.line}>
          <AppText style={s.caption}>Điểm nhận</AppText>
          <AppText style={s.name}>{order.pickupPoint.name}</AppText>
        </View>
      </Card>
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

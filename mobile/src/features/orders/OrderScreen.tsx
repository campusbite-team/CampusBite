import { useQuery } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { isMissingOrder, orderDetail } from './api';
import { groupOf, localTime, payments, vnd, type Order } from './model';
import type { StudentSession } from './session';
import { Feedback, Status, s } from './ui';
import OrderTracking from './OrderTracking';

export default function OrderScreen({ id, session }: { id: string; session: StudentSession }) {
  const focused = useIsFocused();
  const query = useQuery({ ...orderDetail(session, id), enabled: focused });
  const order = query.data;
  const missing = isMissingOrder(query.error);
  const refresh = () => void query.refetch();
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title="Đơn hàng"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student/orders'))}
      />
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={refresh} />}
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
                key={order.id}
                order={order}
                session={session}
                stale={query.isError || query.isPaused}
              />
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function OrderSummary({
  order,
  session,
  stale,
}: {
  order: Order;
  session: StudentSession;
  stale: boolean;
}) {
  const active = groupOf(order.status) === 'active';
  const reason = order.history[order.history.length - 1].reason;
  const progress = <OrderTracking key="tracking" order={order} session={session} stale={stale} />;
  return (
    <>
      <AppText accessibilityRole="header" style={s.title}>
        {active ? 'Theo dõi đơn' : 'Biên lai'} {order.code}
      </AppText>
      <Card style={s.card}>
        <Status status={order.status} />
        <View>
          <AppText style={s.name}>{order.restaurantName}</AppText>
          <AppText style={s.caption}>Đặt lúc {localTime(order.createdAt)}</AppText>
        </View>
        {reason && <AppText style={s.body}>Lý do: {reason}</AppText>}
        <View style={s.line}>
          <AppText style={s.caption}>Điểm nhận</AppText>
          <AppText style={s.name}>{order.pickupPoint.name}</AppText>
          {active && order.status !== 'ARRIVED' && order.etaAt && (
            <AppText style={s.body}>Dự kiến đến lúc {localTime(order.etaAt)}</AppText>
          )}
        </View>
      </Card>
      {active && progress}
      <Card style={s.card}>
        <AppText style={s.name}>Chi tiết món</AppText>
        {order.items.map((line, index) => (
          <View key={index} style={[s.line, s.row]}>
            <View style={s.grow}>
              <AppText style={s.body}>{line.name}</AppText>
              <AppText style={s.caption}>
                {line.quantity} × {vnd(line.unitPrice)}
              </AppText>
              {line.note && <AppText style={s.caption}>{line.note}</AppText>}
            </View>
            <AppText style={s.body}>{vnd(line.quantity * line.unitPrice)}</AppText>
          </View>
        ))}
        {order.note && <AppText style={s.body}>Ghi chú: {order.note}</AppText>}
        <View style={s.line}>
          <View style={s.row}>
            <AppText style={s.body}>Tiền món</AppText>
            <AppText style={s.body}>{vnd(order.subtotal)}</AppText>
          </View>
          <View style={s.row}>
            <AppText style={s.body}>Phí giao</AppText>
            <AppText style={s.body}>{vnd(order.deliveryFee)}</AppText>
          </View>
        </View>
        <View style={[s.line, s.row]}>
          <AppText style={s.name}>Tổng tiền</AppText>
          <AppText style={s.title}>{vnd(order.total)}</AppText>
        </View>
      </Card>
      <Card style={s.card}>
        <AppText style={s.name}>Thanh toán</AppText>
        <AppText style={s.body}>
          {order.paymentMethod === 'COD' ? 'Tiền mặt khi nhận món' : 'Chuyển khoản QR'}
        </AppText>
        <AppText style={s.link}>{payments[order.paymentStatus]}</AppText>
        {order.paymentRejectionReason && (
          <AppText style={s.body}>Lý do từ chối đối soát: {order.paymentRejectionReason}</AppText>
        )}
      </Card>
      {!active && progress}
    </>
  );
}

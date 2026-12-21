import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { useRole } from '../../stores/role';
import { localTime, vnd } from '../orders/model';
import { useOrderSession, type Session } from '../orders/session';
import { Feedback, Status, s } from '../orders/ui';
import { shopOrder } from './api';

// Read only until the merchant order workflow (#27) is integrated.
export default function ShopOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const actor = useOrderSession((s) => s.actor);
  const role = useRole((s) => s.role);
  return actor?.user.role === 'SHOP' && role === 'shop' ? (
    <Details key={actor.user.id + id} actor={actor} id={id} />
  ) : null;
}
function Details({ actor, id }: { actor: Session; id: string }) {
  const query = useQuery(shopOrder(actor, id));
  const unavailable =
    isAxiosError(query.error) && [400, 401, 403, 404].includes(query.error.response?.status ?? 0);
  const order = unavailable ? undefined : query.data;
  const refresh = () => void query.refetch();
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title="Đơn của quán"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/shop/orders'))}
      />
      <ScrollView contentContainerStyle={s.content}>
        {unavailable ? (
          <AppText accessibilityRole="alert">Không thể xem đơn này với tài khoản hiện tại.</AppText>
        ) : (
          <Feedback query={query} retry={refresh} />
        )}
        {order && (
          <>
            <Card style={s.card}>
              <AppText variant="title">{order.code}</AppText>
              <Status status={order.status} />
              <AppText>Đặt lúc {localTime(order.createdAt)}</AppText>
              <AppText>Điểm nhận · {order.pickupPoint.name}</AppText>
            </Card>
            <Card style={s.card}>
              {order.items.map((line, i) => (
                <AppText key={i}>
                  {line.quantity} × {line.name}
                </AppText>
              ))}
              <AppText variant="bodyStrong">Tổng tiền · {vnd(order.total)}</AppText>
            </Card>
            <Button label="Tải lại đơn" variant="secondary" onPress={refresh} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

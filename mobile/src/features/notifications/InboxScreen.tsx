import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Linking, View } from 'react-native';
import { formatTime } from '../../shared/format';
import { colors } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { useCurrentUser } from '../auth/session';
import { s } from '../orders/ui';
import { inbox, reference, type Actor, type Notice } from './api';
import { openNotice, refreshDevice, usePushState } from './NotificationBridge';

const titles: Record<Notice['type'], string> = {
  PAYMENT_CONFIRMED: 'Quán đã xác nhận thanh toán',
  PAYMENT_REJECTED: 'Quán chưa nhận được tiền',
  NEW_ORDER: 'Quán có đơn mới',
  PREPARING: 'Quán đã nhận đơn',
  DELIVERING: 'Đơn đang được giao',
  ARRIVED: 'Đơn đã tới điểm nhận',
  REJECTED: 'Quán đã từ chối đơn',
};

function PermissionCard() {
  const state = usePushState((s) => s.status);
  if (state === 'unsupported') return null;
  const explanation = {
    ready: 'Đã bật thông báo trên thiết bị này.',
    busy: 'Đang kiểm tra cài đặt…',
    ask: 'Bật thông báo để biết khi đơn hàng thay đổi, kể cả khi bạn rời ứng dụng.',
    blocked: 'Thông báo đang tắt trong cài đặt Android. Bạn vẫn có thể xem đơn tại đây.',
    denied: 'Bạn vẫn có thể xem đơn trong ứng dụng khi chưa cấp quyền.',
    unconfigured: 'Bản cài này chưa được cấu hình nhận thông báo. Bạn vẫn xem được hộp thư.',
    granted: 'Đang đăng ký thiết bị…',
    error: 'Chưa đăng ký được thiết bị. Kiểm tra mạng rồi thử lại.',
  };
  return (
    <Card tone="cream" style={s.card}>
      <AppText variant="bodyStrong">Thông báo trên điện thoại</AppText>
      <AppText>{explanation[state]}</AppText>
      {state === 'ready' || state === 'blocked' ? (
        <Button
          variant="secondary"
          label="Mở cài đặt"
          onPress={() =>
            void Linking.openSettings().catch(() => usePushState.setState({ status: 'error' }))
          }
        />
      ) : (
        state !== 'unconfigured' && (
          <Button
            loading={state === 'busy'}
            label={state === 'error' ? 'Thử lại' : 'Bật thông báo'}
            onPress={() => void refreshDevice(true)}
          />
        )
      )}
    </Card>
  );
}
export default function InboxScreen() {
  const user = useCurrentUser();
  return user ? <Inbox key={user.id} actor={user} /> : null;
}
function Inbox({ actor }: { actor: Pick<Actor, 'id' | 'role'> }) {
  const query = useInfiniteQuery(inbox(actor));
  const data = query.data?.pages.flatMap((p) => p.items) ?? [];
  const reload = () => void query.refetch();
  // Only a pull shows the spinner. The 15-second updates run quietly.
  const [pulled, setPulled] = useState(false);
  const pull = () => {
    setPulled(true);
    void query.refetch().finally(() => setPulled(false));
  };
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title="Thông báo"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <FlatList
        contentContainerStyle={s.content}
        data={data}
        keyExtractor={(n) => n.id}
        refreshing={pulled}
        onRefresh={pull}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PermissionCard />
            <View style={s.row}>
              <AppText variant="section">Cập nhật đơn hàng</AppText>
              <Button label="Làm mới" variant="secondary" onPress={reload} />
            </View>
            {(query.isError || query.fetchStatus === 'paused') && (
              <AppText accessibilityRole="alert">
                Chưa thể cập nhật hộp thư. Kiểm tra kết nối và thử làm mới.
              </AppText>
            )}
          </View>
        }
        ListEmptyComponent={
          query.isPending || query.isSuccess ? (
            <AppText>
              {query.isPending ? 'Đang tải thông báo…' : 'Chưa có thông báo về đơn hàng.'}
            </AppText>
          ) : null
        }
        renderItem={({ item }) => (
          <Card style={s.card} onPress={() => openNotice(item)}>
            <View style={s.row}>
              <AppText variant="bodyStrong">{titles[item.type]}</AppText>
              {!item.isRead && (
                <AppText variant="captionStrong" color={colors.brand}>
                  Chưa đọc
                </AppText>
              )}
            </View>
            <View style={s.row}>
              <AppText color={colors.muted} variant="caption">
                {reference(actor, item.orderId)} · {formatTime(item.createdAt)}
              </AppText>
              <AppText color={colors.brand} variant="bodyStrong">
                Xem đơn
              </AppText>
            </View>
          </Card>
        )}
        ListFooterComponent={
          query.hasNextPage ? (
            <Button
              label="Xem thêm"
              variant="secondary"
              loading={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            />
          ) : null
        }
      />
    </Screen>
  );
}

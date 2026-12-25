import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { formatTime } from '../../shared/format';
import { colors, radius, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Icon } from '../../shared/ui/Icon';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { StateView } from '../../shared/ui/StateView';
import { useCurrentUser } from '../auth/session';
import { s } from '../orders/ui';
import { inbox, type Actor, type Notice } from './api';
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

function PermissionStrip() {
  const state = usePushState((st) => st.status);
  if (state === 'unsupported') return null;
  if (state === 'ready') {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => void Linking.openSettings().catch(() => {})}
        style={({ pressed }) => [local.readyStrip, pressed && local.pressed]}
      >
        <Icon name="bell" size={16} color={colors.success} />
        <AppText variant="captionStrong" color={colors.success} style={s.flex}>
          Thông báo đang bật trên máy này
        </AppText>
        <AppText variant="captionStrong" color={colors.brand}>
          Cài đặt
        </AppText>
      </Pressable>
    );
  }

  const explanation = {
    busy: 'Đang kiểm tra cài đặt…',
    ask: 'Bật thông báo để biết khi đơn hàng thay đổi, kể cả khi bạn rời ứng dụng.',
    blocked: 'Thông báo đang tắt trong cài đặt máy. Bạn vẫn có thể xem đơn tại đây.',
    denied: 'Bạn vẫn có thể xem đơn trong ứng dụng khi chưa cấp quyền.',
    unconfigured: 'Bản cài này chưa được cấu hình nhận thông báo. Bạn vẫn xem được hộp thư.',
    granted: 'Đang đăng ký thiết bị…',
    error: 'Chưa đăng ký được thiết bị. Kiểm tra mạng rồi thử lại.',
  };

  return (
    <Card tone="cream" style={s.card}>
      <AppText variant="bodyStrong">Thông báo trên điện thoại</AppText>
      <AppText variant="caption" color={colors.muted}>
        {explanation[state]}
      </AppText>
      {state === 'blocked' ? (
        <Button
          variant="secondary"
          size="sm"
          label="Mở cài đặt"
          onPress={() =>
            void Linking.openSettings().catch(() => usePushState.setState({ status: 'error' }))
          }
        />
      ) : (
        state !== 'unconfigured' && (
          <Button
            size="sm"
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
  const [pulled, setPulled] = useState(false);
  const pull = () => {
    setPulled(true);
    void query.refetch().finally(() => setPulled(false));
  };
  const loadMore = () => {
    if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) {
      void query.fetchNextPage();
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title="Thông báo"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <FlatList
        contentContainerStyle={local.list}
        data={data}
        keyExtractor={(n) => n.id}
        refreshing={pulled}
        onRefresh={pull}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={local.header}>
            <PermissionStrip />
            {(query.isError || query.fetchStatus === 'paused') && (
              <AppText accessibilityRole="alert" color={colors.danger}>
                Chưa thể cập nhật hộp thư. Kéo xuống để thử lại.
              </AppText>
            )}
          </View>
        }
        ListEmptyComponent={
          query.isPending ? (
            <StateView state="loading" label="Đang tải thông báo…" />
          ) : query.isSuccess ? (
            <StateView
              state="empty"
              icon="bell"
              title="Chưa có thông báo nào"
              detail="Cập nhật mới về đơn hàng sẽ xuất hiện tại đây."
            />
          ) : null
        }
        renderItem={({ item }) => (
          <Card
            style={[local.item, !item.isRead && local.itemUnread]}
            onPress={() => openNotice(item)}
            accessibilityLabel={`${titles[item.type]}, đơn ${item.orderCode}${item.isRead ? '' : ', chưa đọc'}`}
          >
            <View style={[local.dot, item.isRead && local.dotRead]} />
            <View style={s.flex}>
              <AppText variant={item.isRead ? 'body' : 'bodyStrong'}>{titles[item.type]}</AppText>
              <AppText color={colors.muted} variant="caption">
                Đơn #{item.orderCode} · {formatTime(item.createdAt)}
              </AppText>
            </View>
            <Icon name="chevronRight" size={18} color={colors.muted} />
          </Card>
        )}
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <ActivityIndicator color={colors.brand} style={local.spinner} />
          ) : null
        }
      />
    </Screen>
  );
}

const local = StyleSheet.create({
  list: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.sm, flexGrow: 1 },
  header: { gap: space.md, paddingBottom: space.xs },
  readyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderRadius: radius.control,
    backgroundColor: colors.successSoft,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  itemUnread: {
    backgroundColor: colors.brandSoft,
    borderColor: colors.brand,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand,
  },
  dotRead: {
    backgroundColor: 'transparent',
  },
  spinner: { paddingVertical: space.md },
  pressed: { opacity: 0.7 },
});

import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { formatTime, formatVnd } from '../../shared/format';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import { Icon } from '../../shared/ui/Icon';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { SegmentedControl } from '../../shared/ui/SegmentedControl';
import { StateView } from '../../shared/ui/StateView';
import { useCurrentUser } from '../auth/session';
import { OrderEta } from './OrderEta';
import { orderList } from './api';
import { detailLabels, groups, newestOrders, type Group, type Order } from './model';
import { Feedback, Status, s } from './ui';

const groupOptions: { key: Group; label: string }[] = [
  { key: 'active', label: groups.active },
  { key: 'closed', label: groups.closed },
];

export default function OrdersScreen() {
  const user = useCurrentUser();
  return (
    <Screen>
      <ScreenHeader title="Đơn hàng" />
      {user && <OrderList key={user.id} userId={user.id} />}
    </Screen>
  );
}

function OrderList({ userId }: { userId: string }) {
  const [group, setGroup] = useState<Group>('active');
  const query = useInfiniteQuery(orderList(userId, group));
  const orders = newestOrders(query.data?.pages.flatMap((page) => page.items) ?? [], group);
  const more = () => {
    if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) {
      void query.fetchNextPage();
    }
  };

  return (
    <>
      <View style={local.segmentWrap}>
        <SegmentedControl options={groupOptions} value={group} onChange={setGroup} />
      </View>
      <FlatList
        key={group}
        data={orders}
        contentContainerStyle={s.content}
        keyExtractor={(item) => item.id}
        onRefresh={() => void query.refetch()}
        refreshing={query.isRefetching}
        onEndReached={more}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          !query.isFetchNextPageError && (query.isPending || query.isError || query.isPaused) ? (
            <Feedback query={query} retry={() => void query.refetch()} />
          ) : null
        }
        ListEmptyComponent={
          query.isSuccess && !query.isPaused ? (
            <StateView
              state="empty"
              icon="orders"
              title={group === 'active' ? 'Không có đơn đang xử lý' : 'Chưa có đơn trong lịch sử'}
              detail={
                group === 'active'
                  ? 'Đơn mới sẽ xuất hiện ở đây khi bạn đặt món.'
                  : 'Đơn hoàn tất, bị từ chối hoặc đã hủy sẽ nằm ở đây.'
              }
              action={{ label: 'Tải lại', onPress: () => void query.refetch() }}
            />
          ) : null
        }
        renderItem={({ item }) => <OrderCard order={item} />}
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <ActivityIndicator color={colors.brand} style={local.spinner} />
          ) : query.isFetchNextPageError ? (
            <Feedback
              query={{ data: undefined, error: query.error, fetchStatus: query.fetchStatus }}
              retry={() => void query.fetchNextPage()}
            />
          ) : null
        }
      />
    </>
  );
}

function OrderCard({ order }: { order: Order }) {
  return (
    <Card
      style={s.card}
      accessibilityLabel={`${order.restaurantName}, đơn ${order.code}, ${detailLabels(order.status).link}`}
      onPress={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })}
    >
      <View style={s.row}>
        <AppText variant="captionStrong" color={colors.brand} style={s.flex} numberOfLines={1}>
          #{order.code}
        </AppText>
        <Status status={order.status} />
      </View>
      <View>
        <AppText style={s.name}>{order.restaurantName}</AppText>
        <AppText style={s.caption}>{formatTime(order.createdAt)}</AppText>
      </View>
      <AppText numberOfLines={2} style={s.body}>
        {order.items.map((i) => i.quantity + ' × ' + i.name).join(', ')}
      </AppText>
      <OrderEta order={order} />
      <View style={[s.line, s.row]}>
        <AppText variant="section" color={colors.brand}>
          {formatVnd(order.total)}
        </AppText>
        <Icon name="chevronRight" size={18} color={colors.muted} />
      </View>
    </Card>
  );
}

const local = StyleSheet.create({
  segmentWrap: { paddingHorizontal: space.screen, paddingBottom: space.xs },
  spinner: { paddingVertical: space.md },
});

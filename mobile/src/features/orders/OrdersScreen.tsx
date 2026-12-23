import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { formatTime, formatVnd } from '../../shared/format';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { StateView } from '../../shared/ui/StateView';
import { colors } from '../../shared/theme';
import { useCurrentUser } from '../auth/session';
import { orderList } from './api';
import { groups, newestOrders, type Group, type Order } from './model';
import { Feedback, Status, s } from './ui';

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
  const more = () => void query.fetchNextPage();
  return (
    <>
      <View style={[s.content, s.row, { paddingVertical: 0 }]} accessibilityRole="tablist">
        {(['active', 'closed'] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: key === group }}
            style={[s.button, s.flex, key !== group && { backgroundColor: colors.card }]}
            onPress={() => setGroup(key)}
          >
            <AppText style={[key === group ? s.buttonText : s.link, s.tabText]}>
              {groups[key]}
            </AppText>
          </Pressable>
        ))}
      </View>
      <FlatList
        key={group}
        data={orders}
        contentContainerStyle={s.content}
        keyExtractor={(item) => item.id}
        onRefresh={() => void query.refetch()}
        refreshing={query.isRefetching}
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
        renderItem={({ item }) => <OrderCard order={item} group={group} />}
        ListFooterComponent={
          query.isFetchingNextPage || query.isFetchNextPageError ? (
            <Feedback
              query={{ data: undefined, error: query.error, fetchStatus: query.fetchStatus }}
              retry={more}
            />
          ) : query.hasNextPage && !query.isFetching ? (
            <Button label="Xem thêm" onPress={more} />
          ) : null
        }
      />
    </>
  );
}

function OrderCard({ order, group }: { order: Order; group: Group }) {
  return (
    <Card
      style={s.card}
      onPress={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })}
    >
      <View style={s.row}>
        <AppText style={s.link}>{order.code}</AppText>
        <Status status={order.status} />
      </View>
      <View>
        <AppText style={s.name}>{order.restaurantName}</AppText>
        <AppText style={s.caption}>{formatTime(order.createdAt)}</AppText>
      </View>
      <AppText numberOfLines={2} style={s.body}>
        {order.items.map((i) => i.quantity + ' × ' + i.name).join(', ')}
      </AppText>
      <View style={[s.line, s.row]}>
        <AppText style={s.name}>{formatVnd(order.total)}</AppText>
        <AppText style={s.link}>{group === 'active' ? 'Theo dõi đơn' : 'Xem biên lai'} ›</AppText>
      </View>
    </Card>
  );
}

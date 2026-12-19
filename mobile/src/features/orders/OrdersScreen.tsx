import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { StateView } from '../../shared/ui/StateView';
import { colors } from '../../shared/theme';
import { orderList } from './api';
import { groups, localTime, newestOrders, vnd, type Group, type Order } from './model';
import { setOrderSession, useOrderSession, type StudentSession } from './session';
import { Feedback, Status, s } from './ui';
import { PreviewLogin } from './PreviewLogin';

const preview = __DEV__ && process.env.EXPO_PUBLIC_ORDER_PREVIEW === '1';
export default function OrdersScreen() {
  const session = useOrderSession((state) => state.session);
  return (
    <Screen>
      <ScreenHeader title="Đơn hàng" />
      {session ? (
        <>
          {preview && (
            <Button
              variant="secondary"
              label="Đổi tài khoản thử"
              onPress={() => setOrderSession(null)}
            />
          )}
          <OrderList key={session.user.id} session={session} />
        </>
      ) : (
        <View style={s.content}>
          {preview ? (
            <PreviewLogin />
          ) : (
            <StateView
              state="empty"
              icon="orders"
              title="Đăng nhập để xem đơn hàng"
              detail="Dùng tài khoản sinh viên để theo dõi đơn và xem lại biên lai."
            />
          )}
        </View>
      )}
    </Screen>
  );
}

function OrderList({ session }: { session: StudentSession }) {
  const [group, setGroup] = useState<Group>('active');
  const query = useInfiniteQuery(orderList(session, group));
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
            <AppText style={key === group ? s.buttonText : s.link}>{groups[key]}</AppText>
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
        <AppText style={s.caption}>{localTime(order.createdAt)}</AppText>
      </View>
      <AppText numberOfLines={2} style={s.body}>
        {order.items.map((i) => i.quantity + ' × ' + i.name).join(', ')}
      </AppText>
      <View style={[s.line, s.row]}>
        <AppText style={s.name}>{vnd(order.total)}</AppText>
        <AppText style={s.link}>{group === 'active' ? 'Theo dõi đơn' : 'Xem biên lai'} ›</AppText>
      </View>
    </Card>
  );
}

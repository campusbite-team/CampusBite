import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { statusLabels } from '../../../shared/orderTerms';
import { colors, space } from '../../../shared/theme';
import { Button } from '../../../shared/ui/Button';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import { useState } from 'react';
import type { ShopOrderAccount } from '../api/orders';
import { OrderChoice } from '../components/OrderChoice';
import { ShopOrderAccess } from '../components/ShopOrderAccess';
import { ShopOrderCard } from '../components/ShopOrderCard';
import { flattenOrders, orderStatuses, type OrderFilter } from '../model';
import { useShopOrders } from '../orderQueries';

const filters: OrderFilter[] = ['all', ...orderStatuses];

export default function ShopOrdersScreen() {
  return (
    <Screen>
      <ScreenHeader title="Đơn hàng" />
      <ShopOrderAccess>{(account) => <OrdersList account={account} />}</ShopOrderAccess>
    </Screen>
  );
}

function OrdersList({ account }: { account: ShopOrderAccount }) {
  const router = useRouter();
  const [filter, setFilter] = useState<OrderFilter>('PENDING');
  const query = useShopOrders(account, filter);
  const online = useIsOnline();
  const failure = query.error ? classifyError(query.error) : undefined;
  const orders = query.data ? flattenOrders(query.data.pages) : [];

  async function retry() {
    if (await recheckNetwork()) await query.refetch();
  }

  function loadMore() {
    if (query.hasNextPage && !query.isFetching && !query.isFetchNextPageError) {
      void query.fetchNextPage();
    }
  }

  return (
    <>
      <View style={s.filters}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.choices}
        >
          {filters.map((status) => (
            <OrderChoice
              key={status}
              pill
              label={status === 'all' ? 'Tất cả' : statusLabels[status]}
              selected={filter === status}
              onPress={() => setFilter(status)}
            />
          ))}
        </ScrollView>
      </View>
      {failure?.kind === 'auth' || (!query.data && failure) ? (
        <View style={s.content}>
          <StateView
            state="failure"
            failure={failure}
            onRetry={() => void retry()}
            retrying={query.isRefetching}
          />
        </View>
      ) : !query.data ? (
        <View style={s.content}>
          {query.fetchStatus === 'paused' ? (
            <StateView state="failure" failure={{ kind: 'offline' }} onRetry={() => void retry()} />
          ) : (
            <StateView state="loading" label="Đang tải đơn hàng" />
          )}
        </View>
      ) : (
        <FlatList
          key={filter}
          data={orders}
          keyExtractor={(order) => order.id}
          contentContainerStyle={s.content}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void retry()}
              tintColor={colors.brand}
              colors={[colors.brand]}
            />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            !online ? (
              <NoticeCard
                title="Chưa có kết nối mạng"
                detail="Đang hiển thị dữ liệu lần tải trước. Chạm để thử lại."
                icon="offline"
                onPress={() => void retry()}
              />
            ) : failure && !query.isFetchNextPageError ? (
              <NoticeCard
                title="Chưa cập nhật được đơn hàng"
                detail="Đang hiển thị dữ liệu lần tải trước. Chạm để thử lại."
                onPress={() => void retry()}
              />
            ) : null
          }
          ListEmptyComponent={
            <StateView
              state="empty"
              icon="orders"
              title={filter === 'PENDING' ? 'Chưa có đơn chờ' : 'Chưa có đơn hàng'}
            />
          }
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivityIndicator color={colors.brand} style={s.spinner} />
            ) : query.isFetchNextPageError && query.hasNextPage ? (
              <Button
                variant="secondary"
                label="Thử tải thêm"
                disabled={query.isRefetching}
                onPress={() => void query.fetchNextPage()}
              />
            ) : null
          }
          renderItem={({ item }) => (
            <ShopOrderCard
              order={item}
              onPress={() => router.push({ pathname: '/shop-order/[id]', params: { id: item.id } })}
            />
          )}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  filters: { marginBottom: space.xs },
  choices: { gap: space.sm, paddingHorizontal: space.screen, paddingVertical: space.xs },
  content: { gap: space.md, padding: space.screen, paddingTop: space.sm, flexGrow: 1 },
  spinner: { paddingVertical: space.md },
});

import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { formatVnd } from '../../../shared/format';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { StateView } from '../../../shared/ui/StateView';
import { useCart } from '../../../stores/cart';
import { PickupSelector } from '../../pickup/PickupSelector';
import { CartBar } from '../components/CartBar';
import { DishCard } from '../components/DishCard';
import { visibleDishes, type Dish, type Restaurant } from '../model';
import { useAddToCart } from '../useAddToCart';
import { restaurantKeys, useMenu, useRestaurant } from '../useRestaurants';
import { dishHref } from '../routes';

/** S03 · Chi tiết quán và thực đơn. */
export default function RestaurantScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const params = useLocalSearchParams<{ id: string }>();
  const id = z.uuid().safeParse(params.id).success ? params.id : undefined;
  const shopQuery = useRestaurant(id);
  const menuQuery = useMenu(id);
  const shop = screenState(shopQuery);
  const dishes = screenState(menuQuery);
  const cartShopId = useCart((state) => state.shop?.id);
  const cartLines = useCart((state) => state.lines);
  const addToCart = useAddToCart();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(
    () => (id ? client.invalidateQueries({ queryKey: restaurantKeys.detail(id) }) : undefined),
    [client, id],
  );

  // Kiểm tra lại mạng trước như màn Khám phá, để nút Thử lại không đợi NetInfo tự cập nhật.
  const retry = useCallback(async () => {
    if (await recheckNetwork()) await refresh();
  }, [refresh]);

  // Quay về từ chi tiết món hoặc giỏ thì tải lại để thấy món vừa hết; lần mở đầu đã tự tải.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) void refresh();
      focusedOnce.current = true;
    }, [refresh]),
  );

  const items = useMemo(
    () => (dishes.kind === 'ready' ? visibleDishes(dishes.data) : []),
    [dishes],
  );
  const inCart = (dishId: string) =>
    cartShopId === id ? (cartLines.find((l) => l.dishId === dishId)?.quantity ?? 0) : 0;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  if (!id || (shop.kind === 'failure' && shop.failure.status === 404)) {
    return (
      <Screen>
        <ScreenHeader title="Chi tiết quán" onBack={goBack} />
        <View style={s.center}>
          <StateView
            state="empty"
            icon="store"
            title="Không tìm thấy quán"
            detail="Quán có thể đã ngừng hoạt động trên CampusBite."
            action={{ label: 'Về trang Khám phá', onPress: () => router.replace('/student') }}
          />
        </View>
      </Screen>
    );
  }

  if (shop.kind !== 'ready') {
    return (
      <Screen>
        <ScreenHeader title="Chi tiết quán" onBack={goBack} />
        <View style={s.center}>
          {shop.kind === 'loading' ? (
            <StateView state="loading" label="Đang tải quán…" />
          ) : (
            <StateView
              state="failure"
              failure={shop.failure}
              onRetry={() => void retry()}
              retrying={shopQuery.isFetching}
            />
          )}
        </View>
      </Screen>
    );
  }

  const info = shop.data;
  const quickAdd = (dish: Dish) =>
    void addToCart({
      shop: { id: info.id, name: info.name, isOpen: info.isOpen },
      dish,
      quantity: 1,
      mode: 'increment',
    });

  return (
    <Screen>
      <ScreenHeader title="Chi tiết quán" onBack={goBack} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <DishCard
            item={item}
            shopOpen={info.isOpen}
            inCart={inCart(item.id)}
            onOpen={() => router.push(dishHref(info.id, item.id))}
            onQuickAdd={() => quickAdd(item)}
          />
        )}
        ListHeaderComponent={<ShopHeader shop={info} />}
        ListEmptyComponent={
          dishes.kind === 'loading' ? (
            <StateView state="loading" label="Đang tải thực đơn…" />
          ) : dishes.kind === 'failure' ? (
            <StateView
              state="failure"
              failure={dishes.failure}
              onRetry={() => void retry()}
              retrying={menuQuery.isFetching}
            />
          ) : (
            <StateView
              state="empty"
              icon="menu"
              title="Quán chưa có món"
              detail="Thực đơn sẽ hiện ở đây khi quán thêm món."
            />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
        contentContainerStyle={s.content}
      />
      <CartBar shopId={info.id} />
    </Screen>
  );
}

function ShopHeader({ shop }: { shop: Restaurant }) {
  const fee = shop.deliveryFee === 0 ? 'Miễn phí giao' : `Phí giao ${formatVnd(shop.deliveryFee)}`;
  return (
    <View style={s.header}>
      <RemoteImage uri={shop.imageUrl} style={s.hero} fallbackIcon="store" />
      <View style={s.title}>
        <AppText variant="heading" accessibilityRole="header">
          {shop.name}
        </AppText>
        <AppText color={colors.muted}>
          {shop.address} · {fee}
        </AppText>
        <AppText variant="captionStrong" color={shop.isOpen ? colors.success : colors.danger}>
          {shop.isOpen ? 'Đang nhận đơn' : 'Tạm đóng'}
        </AppText>
      </View>
      {!shop.isOpen && (
        <NoticeCard
          icon="lock"
          title="Quán đang tạm đóng"
          detail="Bạn vẫn xem được thực đơn, nhưng chưa đặt món được cho tới khi quán mở lại."
        />
      )}
      <PickupSelector />
      <SectionHeader title="Thực đơn" />
    </View>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.md },
  header: { gap: space.lg, marginBottom: space.xs },
  // Ảnh tràn hết bề ngang như CB/Card/Hero shop, bù lại phần padding của danh sách.
  hero: { height: 172, marginHorizontal: -space.screen },
  title: { gap: space.xs },
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
});

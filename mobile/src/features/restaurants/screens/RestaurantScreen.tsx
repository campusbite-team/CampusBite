import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { formatVnd } from '../../../shared/format';
import { colors, radius, shadows, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Icon } from '../../../shared/ui/Icon';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { StateView } from '../../../shared/ui/StateView';
import { showToast } from '../../../shared/ui/Toast';
import { useCart } from '../../../stores/cart';
import { PickupSelector } from '../../pickup/PickupSelector';
import { CartBar } from '../components/CartBar';
import { DishCard } from '../components/DishCard';
import { visibleDishes, type Dish, type Restaurant } from '../model';
import { dishHref } from '../routes';
import { useAddToCart } from '../useAddToCart';
import { restaurantKeys, useMenu, useRestaurant } from '../useRestaurants';

/** S03 · Chi tiết quán và thực đơn (ảnh cover tràn đỉnh, ẩn tab bar). */
export default function RestaurantScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const { top } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const id = z.uuid().safeParse(params.id).success ? params.id : undefined;
  const shopQuery = useRestaurant(id);
  const menuQuery = useMenu(id);
  const shop = screenState(shopQuery);
  const dishes = screenState(menuQuery);
  const cartShopId = useCart((state) => state.shop?.id);
  const cartLines = useCart((state) => state.lines);
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);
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
  const cartLineOf = (dishId: string) =>
    cartShopId === id ? cartLines.find((l) => l.dishId === dishId) : undefined;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  if (!id || (shop.kind === 'failure' && shop.failure.status === 404)) {
    return (
      <Screen edges={['top', 'bottom']}>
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
      <Screen edges={['top', 'bottom']}>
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

  const removeDish = (dish: Dish) => {
    const existing = cartLineOf(dish.id);
    remove(dish.id);
    if (!existing) return;
    showToast({
      message: `Đã bỏ ${dish.name}`,
      action: {
        label: 'Hoàn tác',
        onPress: () =>
          void addToCart({
            shop: { id: info.id, name: info.name, isOpen: info.isOpen },
            dish,
            quantity: existing.quantity,
            note: existing.note,
            mode: 'set',
          }),
      },
    });
  };

  return (
    <Screen edges={[]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        hitSlop={8}
        onPress={goBack}
        style={({ pressed }) => [s.floatingBack, { top: top + space.sm }, pressed && s.pressed]}
      >
        <View style={s.circleBtn}>
          <Icon name="back" size={20} color={colors.brand} />
        </View>
      </Pressable>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const line = cartLineOf(item.id);
          return (
            <DishCard
              item={item}
              shopOpen={info.isOpen}
              inCart={line?.quantity ?? 0}
              onOpen={() => router.push(dishHref(info.id, item.id))}
              onQuickAdd={() => quickAdd(item)}
              onSetQuantity={(quantity) => setQuantity(item.id, quantity)}
              onRemove={() => removeDish(item)}
            />
          );
        }}
        ListHeaderComponent={<ShopHeader shop={info} topInset={top} />}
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
      <CartBar shopId={info.id} safeBottom />
    </Screen>
  );
}

function ShopHeader({ shop, topInset }: { shop: Restaurant; topInset: number }) {
  const fee = shop.deliveryFee === 0 ? 'Miễn phí giao' : `Phí giao ${formatVnd(shop.deliveryFee)}`;
  return (
    <View style={s.header}>
      <RemoteImage
        uri={shop.imageUrl}
        style={[s.hero, { height: 196 + topInset }]}
        fallbackIcon="store"
      />
      <View style={s.sheetCap}>
        <View style={s.title}>
          <AppText variant="heading" accessibilityRole="header">
            {shop.name}
          </AppText>
          <AppText color={colors.muted}>
            {shop.address} · {fee}
          </AppText>
          <View style={[s.statusPill, shop.isOpen ? s.pillOpen : s.pillClosed]}>
            <AppText variant="captionStrong" color={shop.isOpen ? colors.success : colors.danger}>
              {shop.isOpen ? 'Đang nhận đơn' : 'Tạm đóng'}
            </AppText>
          </View>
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
    </View>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.md },
  header: { marginBottom: space.xs },
  hero: { marginHorizontal: -space.screen },
  sheetCap: {
    marginTop: -20,
    marginHorizontal: -space.screen,
    paddingHorizontal: space.screen,
    paddingTop: space.lg,
    borderTopLeftRadius: radius.card + 4,
    borderTopRightRadius: radius.card + 4,
    backgroundColor: colors.canvas,
    gap: space.md,
  },
  title: { gap: space.xs },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  pillOpen: { backgroundColor: colors.successSoft },
  pillClosed: { backgroundColor: colors.dangerSoft },
  floatingBack: {
    position: 'absolute',
    left: space.screen,
    width: touchTarget,
    height: touchTarget,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  pressed: { opacity: 0.8 },
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
});

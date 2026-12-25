import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { colors, fonts, radius, shadows, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { Screen } from '../../../shared/ui/Screen';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { StateView } from '../../../shared/ui/StateView';
import { BellButton } from '../../notifications/BellButton';
import { useSelectedPickupName } from '../../pickup/usePickupPoints';
import { CartBar } from '../components/CartBar';
import { ShopCard } from '../components/ShopCard';
import { shopHref } from '../routes';
import { restaurantKeys, useRestaurants } from '../useRestaurants';

type Filter = 'all' | 'open' | 'freeship';

const filterOptions: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'open', label: 'Đang mở' },
  { key: 'freeship', label: 'Miễn phí giao' },
];

/** Đợi ngừng gõ 300ms mới tìm. Xoá hết chữ thì trả danh sách đầy đủ ngay. */
function useDebounced(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), value ? 300 : 0);
    return () => clearTimeout(timer);
  }, [value]);
  return value && settled;
}

const promo = require('../../../../assets/images/promo-lunch.jpg');

/** S01 · Khám phá: ghim thanh vị trí, tìm kiếm và bộ lọc trên đầu khi cuộn danh sách quán. */
export default function DiscoverScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const pickupName = useSelectedPickupName();
  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [scrolled, setScrolled] = useState(false);
  const search = useDebounced(keyword.trim());
  const query = useRestaurants(search, { openOnly: filter === 'open' });
  const online = useIsOnline();
  const [retrying, setRetrying] = useState(false);
  const [pulling, setPulling] = useState(false);
  const state = screenState(query);
  const rawItems = useMemo(
    () => (state.kind === 'ready' ? state.data.pages.flatMap((page) => page.items) : []),
    [state],
  );
  const items = useMemo(() => {
    if (filter === 'freeship') return rawItems.filter((item) => item.deliveryFee === 0);
    return rawItems;
  }, [filter, rawItems]);

  // Quay về màn này thì tải lại ngầm để thấy quán vừa đóng hoặc mở; lần mở đầu đã tự tải.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current)
        void client.invalidateQueries({ queryKey: restaurantKeys.lists }, { cancelRefetch: false });
      focusedOnce.current = true;
    }, [client]),
  );

  function loadMore() {
    if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) {
      void query.fetchNextPage();
    }
  }

  async function pull() {
    setPulling(true);
    try {
      await query.refetch();
    } finally {
      setPulling(false);
    }
  }

  async function retry() {
    setRetrying(true);
    try {
      if (await recheckNetwork()) await query.refetch();
    } finally {
      setRetrying(false);
    }
  }

  const listHeader = (
    <View style={s.listHeader}>
      {/* Đang tìm hoặc lọc thì ẩn banner để kết quả lên gần đầu màn hình. */}
      {!keyword && filter === 'all' && (
        <Card tone="cream" style={s.promo}>
          <View style={s.flex}>
            <AppText variant="title">{'Bữa trưa,\nkhỏi đợi lâu.'}</AppText>
            <AppText variant="caption" color={colors.muted} style={s.promoNote}>
              Đặt trước, nhận tại cổng KTX
            </AppText>
          </View>
          <Image source={promo} style={s.promoImage} accessibilityIgnoresInvertColors />
        </Card>
      )}
      {!online && state.kind === 'ready' && (
        <Pressable accessibilityRole="button" onPress={retry} style={s.offlineBar}>
          <Icon name="offline" size={16} color={colors.warning} />
          <AppText variant="captionStrong" color={colors.warning} style={s.flex}>
            Đang ngoại tuyến · Danh sách có thể chưa mới
          </AppText>
        </Pressable>
      )}
      <SectionHeader title="Quán trong khu vực" />
    </View>
  );

  return (
    <Screen>
      <View style={[s.stickyTop, scrolled && s.stickyScrolled]}>
        <View style={s.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Giao đến: ${pickupName ?? 'Chọn điểm nhận món'}. Bấm để đổi`}
            android_ripple={{ color: colors.cream }}
            onPress={() => router.push('/pickup')}
            style={({ pressed }) => [s.location, pressed && s.pressed]}
          >
            <AppText variant="caption" color={colors.muted}>
              Giao đến
            </AppText>
            <View style={s.locationRow}>
              <Icon name="pin" size={16} color={colors.brand} />
              <AppText variant="section" color={colors.brand} numberOfLines={1} style={s.shrink}>
                {pickupName ?? 'Chọn điểm nhận món'}
              </AppText>
              <Icon name="chevronDown" size={18} color={colors.brand} />
            </View>
          </Pressable>
          <BellButton />
        </View>

        <View style={s.search}>
          <Icon name="search" size={20} color={colors.muted} />
          <TextInput
            value={keyword}
            onChangeText={setKeyword}
            placeholder="Tìm món, quán quanh đây"
            maxLength={100}
            autoCorrect={false}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            accessibilityLabel="Tìm quán"
            style={s.input}
          />
          {keyword.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa tìm kiếm"
              hitSlop={8}
              onPress={() => setKeyword('')}
              style={({ pressed }) => [s.clearBtn, pressed && s.pressed]}
            >
              <Icon name="x" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chips}
        >
          {filterOptions.map((opt) => {
            const active = opt.key === filter;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                android_ripple={{ color: 'rgba(66,91,154,0.1)' }}
                onPress={() => setFilter(opt.key)}
                style={({ pressed }) => [s.chip, active && s.chipActive, pressed && s.pressed]}
              >
                <AppText
                  variant={active ? 'captionStrong' : 'caption'}
                  color={active ? colors.onBrand : colors.ink}
                >
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ShopCard item={item} onPress={() => router.push(shopHref(item.id))} />
        )}
        onScroll={(e) => {
          const next = e.nativeEvent.contentOffset.y > 4;
          if (next !== scrolled) setScrolled(next);
        }}
        scrollEventThrottle={16}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <ActivityIndicator color={colors.brand} style={s.more} />
          ) : query.isFetchNextPageError ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void query.fetchNextPage()}
              style={s.moreRetry}
            >
              <AppText variant="captionStrong" color={colors.brand}>
                Chưa tải được thêm quán · Thử lại
              </AppText>
            </Pressable>
          ) : null
        }
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          state.kind === 'loading' ? (
            <StateView state="loading" label="Đang tải quán…" />
          ) : state.kind === 'failure' ? (
            <StateView
              state="failure"
              failure={state.failure}
              onRetry={retry}
              retrying={retrying}
            />
          ) : search || filter !== 'all' ? (
            <StateView
              state="empty"
              icon="search"
              title="Không tìm thấy quán phù hợp"
              detail="Thử xóa bộ lọc hoặc tìm từ khóa ngắn hơn như “khu B”."
              action={
                filter !== 'all'
                  ? { label: 'Xem tất cả quán', onPress: () => setFilter('all') }
                  : undefined
              }
            />
          ) : (
            <StateView
              state="empty"
              icon="store"
              title="Chưa có quán nào"
              detail="Các quán trong khu vực sẽ hiện ở đây khi bắt đầu nhận đơn."
              action={{ label: 'Tải lại', onPress: () => void query.refetch() }}
            />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => void pull()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={s.content}
      />
      <CartBar />
    </Screen>
  );
}

const s = StyleSheet.create({
  stickyTop: {
    backgroundColor: colors.canvas,
    paddingHorizontal: space.screen,
    paddingTop: space.xs,
    paddingBottom: space.sm,
    gap: space.sm + 2,
    zIndex: 5,
  },
  stickyScrolled: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    ...shadows.card,
  },
  content: {
    paddingHorizontal: space.screen,
    paddingTop: space.xs,
    paddingBottom: space.xl,
    gap: space.md,
  },
  listHeader: { gap: space.md },
  topBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  location: {
    flex: 1,
    minHeight: touchTarget,
    justifyContent: 'center',
    borderRadius: radius.chip,
  },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  shrink: { flexShrink: 1 },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  search: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.md,
    paddingRight: space.xs,
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
    ...shadows.card,
  },
  input: {
    flex: 1,
    minHeight: touchTarget,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { gap: space.sm, paddingVertical: 2 },
  chip: {
    minHeight: 38,
    paddingHorizontal: space.lg,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.md,
    paddingVertical: space.md,
    minHeight: 104,
  },
  promoNote: { marginTop: space.xs },
  promoImage: { width: 84, height: 84, borderRadius: radius.chip },
  more: { paddingVertical: space.lg },
  moreRetry: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  offlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.chip,
    backgroundColor: colors.cream,
  },
});

import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { colors, fonts, radius, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { Screen } from '../../../shared/ui/Screen';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { StateView } from '../../../shared/ui/StateView';
import { PickupSelector } from '../../pickup/PickupSelector';
import { CartBar } from '../components/CartBar';
import { ShopCard } from '../components/ShopCard';
import { restaurantKeys, useRestaurants } from '../useRestaurants';
import { shopHref } from '../routes';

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

/** S01 · Khám phá. */
export default function DiscoverScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const [keyword, setKeyword] = useState('');
  const search = useDebounced(keyword.trim());
  const query = useRestaurants(search);
  const online = useIsOnline();
  const [retrying, setRetrying] = useState(false);
  const [pulling, setPulling] = useState(false);
  const state = screenState(query);
  const items = useMemo(
    () => (state.kind === 'ready' ? state.data.pages.flatMap((page) => page.items) : []),
    [state],
  );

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

  const header = (
    <View style={s.header}>
      <AppText variant="heading" accessibilityRole="header">
        Hôm nay ăn gì?
      </AppText>
      <PickupSelector />
      <View style={s.search}>
        <Icon name="search" color={colors.brand} />
        <TextInput
          value={keyword}
          onChangeText={setKeyword}
          placeholder="Tìm tên quán hoặc khu vực"
          maxLength={100}
          autoCorrect={false}
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          accessibilityLabel="Tìm quán"
          style={s.input}
        />
      </View>
      {/* Đang tìm thì ẩn banner để kết quả lên gần ô tìm kiếm. */}
      {!keyword && (
        <Card tone="cream" style={s.promo}>
          <View style={s.flex}>
            <AppText variant="title">{'Bữa trưa,\nkhỏi đợi lâu.'}</AppText>
            <AppText variant="caption" color={colors.muted} style={s.promoNote}>
              {'Đặt trước,\nnhận tại cổng KTX'}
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
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ShopCard item={item} onPress={() => router.push(shopHref(item.id))} />
        )}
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
        ListHeaderComponent={header}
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
          ) : search ? (
            <StateView
              state="empty"
              icon="search"
              title="Không tìm thấy quán phù hợp"
              detail="Thử từ khoá ngắn hơn, tên quán khác hoặc khu vực như “khu B”."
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
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.lg },
  header: { gap: space.lg, paddingTop: space.lg },
  flex: { flex: 1 },
  search: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: 15,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
  },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: 20,
    paddingRight: 12,
    paddingVertical: 12,
    minHeight: 116,
  },
  promoNote: { marginTop: space.md },
  promoImage: { width: 92, height: 92, borderRadius: 12 },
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

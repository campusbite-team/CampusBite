import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { colors, radius, shadows, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Icon } from '../../../shared/ui/Icon';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import type { ShopMenuKey } from '../api/shopMenu';
import { MenuDishCard } from '../components/MenuDishCard';
import { useShopMenu, useShopMenuKey } from '../useShopMenu';

export default function ShopMenuScreen() {
  const queryKey = useShopMenuKey();

  return (
    <Screen>
      <ScreenHeader title="Thực đơn" />
      {queryKey ? (
        <ShopMenuContent key={queryKey.join(':')} queryKey={queryKey} />
      ) : (
        <View style={s.center}>
          <StateView state="failure" failure={{ kind: 'auth' }} />
        </View>
      )}
    </Screen>
  );
}

function ShopMenuContent({ queryKey }: { queryKey: ShopMenuKey }) {
  const router = useRouter();
  const query = useShopMenu(queryKey);
  const refreshFailure = query.error ? classifyError(query.error) : undefined;
  const state =
    refreshFailure?.kind === 'auth'
      ? ({ kind: 'failure', failure: refreshFailure } as const)
      : screenState(query);

  async function refresh() {
    if (await recheckNetwork()) await query.refetch();
  }

  return (
    <View style={s.wrap}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void refresh()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
      >
        {state.kind === 'loading' && <StateView state="loading" label="Đang tải thực đơn" />}
        {state.kind === 'failure' && (
          <StateView
            state="failure"
            failure={state.failure}
            onRetry={() => void refresh()}
            retrying={query.isRefetching}
          />
        )}
        {state.kind === 'ready' && (
          <>
            {refreshFailure && (
              <NoticeCard
                title="Chưa tải được thực đơn mới"
                detail="Đang hiển thị dữ liệu lần tải trước. Kéo xuống để thử lại."
              />
            )}
            {state.data.length === 0 && (
              <StateView
                state="empty"
                icon="menu"
                title="Chưa có món nào"
                detail="Quán hiện với sinh viên sau khi bạn thêm món đầu tiên."
              />
            )}
            {state.data.map((dish) => (
              <MenuDishCard key={dish.id} dish={dish} queryKey={queryKey} />
            ))}
          </>
        )}
      </ScrollView>

      {state.kind === 'ready' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thêm món mới"
          android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
          onPress={() => router.navigate('/shop-dish')}
          style={({ pressed }) => [s.fab, pressed && s.pressed]}
        >
          <Icon name="plus" size={20} color={colors.onBrand} />
          <AppText variant="button" color={colors.onBrand}>
            Thêm món
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1 },
  center: { flex: 1, padding: space.screen, justifyContent: 'center' },
  content: {
    padding: space.screen,
    paddingTop: space.xs,
    paddingBottom: 92,
    gap: space.md,
    flexGrow: 1,
  },
  fab: {
    position: 'absolute',
    right: space.screen,
    bottom: space.lg,
    minHeight: Math.max(52, touchTarget),
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    paddingHorizontal: space.lg + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    overflow: 'hidden',
    ...shadows.fab,
  },
  pressed: { opacity: 0.9 },
});

import { useQuery } from '@tanstack/react-query';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { colors, space } from '../../../shared/theme';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import { auth, useCurrentUser } from '../../auth/session';
import { getShopMenu, type ShopMenuKey } from '../api/shopMenu';
import { MenuDishCard } from '../components/MenuDishCard';

export default function ShopMenuScreen() {
  const user = useCurrentUser();
  const shopId = user?.role === 'SHOP' ? user.shopId : undefined;
  const epoch = auth.epoch();

  return (
    <Screen>
      <ScreenHeader title="Thực đơn" />
      {shopId ? (
        <ShopMenuContent key={`${shopId}:${epoch}`} queryKey={['shop-menu', shopId, epoch]} />
      ) : (
        <View style={s.content}>
          <StateView state="failure" failure={{ kind: 'auth' }} />
        </View>
      )}
    </Screen>
  );
}

function ShopMenuContent({ queryKey }: { queryKey: ShopMenuKey }) {
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => getShopMenu(signal),
    gcTime: 0,
  });
  const refreshFailure = query.error ? classifyError(query.error) : undefined;
  const state =
    refreshFailure?.kind === 'auth'
      ? ({ kind: 'failure', failure: refreshFailure } as const)
      : screenState(query);

  async function refresh() {
    if (await recheckNetwork()) await query.refetch();
  }

  return (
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
            <StateView state="empty" icon="menu" title="Chưa có món nào" />
          )}
          {state.data.map((dish) => (
            <MenuDishCard key={dish.id} dish={dish} queryKey={queryKey} />
          ))}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.screen, paddingTop: space.md, gap: space.md, flexGrow: 1 },
});

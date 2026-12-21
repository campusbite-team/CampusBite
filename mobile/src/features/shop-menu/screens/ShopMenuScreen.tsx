import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { colors, space } from '../../../shared/theme';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import { getShopMenu, type ShopMenuKey } from '../api/shopMenu';
import { MenuDishCard } from '../components/MenuDishCard';

export default function ShopMenuScreen() {
  // #23 sẽ cấp danh tính quán. Hiện tại chỉ giữ cache riêng cho lần mở màn hình này.
  const queryKey: ShopMenuKey = ['shop-menu', useId()];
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
    <Screen>
      <ScreenHeader title="Thực đơn" />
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
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: space.screen, paddingTop: space.md, gap: space.md, flexGrow: 1 },
});

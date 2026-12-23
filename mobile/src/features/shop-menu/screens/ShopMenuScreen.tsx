import { useRouter } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { colors, space } from '../../../shared/theme';
import { Button } from '../../../shared/ui/Button';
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
        <View style={s.content}>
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
          <Button label="Thêm món" onPress={() => router.navigate('/shop/menu/dish')} />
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

import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { space } from '../../../shared/theme';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { StateView } from '../../../shared/ui/StateView';
import type { ShopOrderAccount } from '../api/orders';
import { flattenOrders } from '../model';
import { useShopOrders } from '../orderQueries';
import { ShopOrderAccess } from './ShopOrderAccess';
import { ShopOrderCard } from './ShopOrderCard';

export function PendingShopOrder() {
  return <ShopOrderAccess>{(account) => <PendingOrder account={account} />}</ShopOrderAccess>;
}

function PendingOrder({ account }: { account: ShopOrderAccount }) {
  const router = useRouter();
  const query = useShopOrders(account, 'PENDING');
  const online = useIsOnline();
  const failure = query.error ? classifyError(query.error) : undefined;
  const pending = query.data ? flattenOrders(query.data.pages)[0] : undefined;

  async function retry() {
    if (await recheckNetwork()) await query.refetch();
  }

  if (failure?.kind === 'auth' || (!query.data && failure)) {
    return (
      <StateView
        state="failure"
        failure={failure}
        onRetry={() => void retry()}
        retrying={query.isRefetching}
      />
    );
  }
  if (!query.data && query.fetchStatus === 'paused') {
    return <StateView state="failure" failure={{ kind: 'offline' }} onRetry={() => void retry()} />;
  }
  if (!query.data) return <StateView state="loading" label="Đang tải đơn chờ" />;
  return (
    <View style={{ gap: space.sm }}>
      {(!online || failure) && (
        <NoticeCard
          title={online ? 'Chưa cập nhật được đơn chờ' : 'Chưa có kết nối mạng'}
          detail="Đang hiển thị kết quả lần tải trước. Chạm để thử lại."
          icon={online ? 'alert' : 'offline'}
          onPress={() => void retry()}
        />
      )}
      {pending ? (
        <ShopOrderCard
          order={pending}
          onPress={() =>
            router.push(
              { pathname: '/shop/orders/[id]', params: { id: pending.id } },
              { withAnchor: true },
            )
          }
        />
      ) : (
        <StateView state="empty" icon="orders" title="Chưa có đơn chờ" />
      )}
    </View>
  );
}

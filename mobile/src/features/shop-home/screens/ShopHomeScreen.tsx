import { ScrollView, StyleSheet, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { InboxLink } from '../../notifications/InboxLink';
import { PushPrompt } from '../../notifications/PushPrompt';
import { confirmSignOut } from '../../auth/confirmSignOut';
import type { ShopOrderAccount } from '../../shop-orders/api/orders';
import { FirstDishCard } from '../../shop-menu/components/FirstDishCard';
import { PendingShopOrder } from '../../shop-orders/components/PendingShopOrder';
import { ShopOrderAccess } from '../../shop-orders/components/ShopOrderAccess';
import { useShopOverview } from '../../shop-orders/orderQueries';
import { AvailabilityCard } from '../components/AvailabilityCard';

/** H01 · Tổng quan quán với đơn chờ mới nhất. */
export default function ShopHomeScreen() {
  return (
    <Screen>
      <ScreenHeader title="Quán của bạn" />
      <ScrollView contentContainerStyle={s.content}>
        <InboxLink />
        <ShopOrderAccess>
          {(account) => (
            <>
              <FirstDishCard />
              <PushPrompt userId={account.userId} benefit="Báo bạn ngay khi có đơn mới." />
              <Overview account={account} />
              <View style={s.group}>
                <SectionHeader title="Đơn cần xử lý" />
                <PendingShopOrder account={account} />
              </View>
            </>
          )}
        </ShopOrderAccess>
        <Button variant="secondary" label="Đăng xuất" onPress={() => void confirmSignOut()} />
      </ScrollView>
    </Screen>
  );
}

function Overview({ account }: { account: ShopOrderAccount }) {
  const query = useShopOverview(account);
  const online = useIsOnline();
  const failure = query.error ? classifyError(query.error) : undefined;
  const overview = failure?.kind === 'auth' ? undefined : query.data;

  async function refresh() {
    if (await recheckNetwork()) await query.refetch();
  }

  return (
    <>
      <AvailabilityCard account={account} isOpen={overview?.restaurant.isOpen} />
      <Card style={s.stats}>
        <AppText variant="caption" color={colors.muted}>
          Hôm nay
        </AppText>
        <View accessibilityLiveRegion="polite">
          <AppText
            variant="heading"
            accessibilityLabel={overview ? `${overview.completedToday} đơn hoàn tất` : undefined}
          >
            {overview?.completedToday ?? '—'}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            Đơn hoàn tất
          </AppText>
        </View>
      </Card>
      {failure?.kind === 'auth' ? (
        <AppText variant="caption" color={colors.muted}>
          Cần đăng nhập lại để xem trạng thái quán.
        </AppText>
      ) : (
        (!online || failure) && (
          <NoticeCard
            title="Chưa cập nhật được trạng thái quán"
            detail={
              overview
                ? 'Đang hiển thị dữ liệu lần tải trước. Chạm để thử lại.'
                : 'Chạm để thử lại.'
            }
            onPress={() => void refresh()}
          />
        )
      )}
    </>
  );
}

const s = StyleSheet.create({
  content: { padding: space.screen, paddingTop: space.md, gap: space.lg },
  stats: { padding: 15, gap: space.md },
  group: { gap: space.xs },
});

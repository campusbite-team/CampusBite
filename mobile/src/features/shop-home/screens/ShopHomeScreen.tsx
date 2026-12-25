import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { BellButton } from '../../notifications/BellButton';
import { PushPrompt } from '../../notifications/PushPrompt';
import { FirstDishCard } from '../../shop-menu/components/FirstDishCard';
import type { ShopOrderAccount } from '../../shop-orders/api/orders';
import { PendingShopOrder } from '../../shop-orders/components/PendingShopOrder';
import { ShopOrderAccess } from '../../shop-orders/components/ShopOrderAccess';
import { useShopOverview } from '../../shop-orders/orderQueries';
import { AvailabilityCard } from '../components/AvailabilityCard';

/** H01 · Tổng quan quán: 2 ô trạng thái gọn ở trên để đơn cần xử lý hiện ngay màn đầu tiên. */
export default function ShopHomeScreen() {
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  async function pull() {
    setRefreshing(true);
    try {
      if (await recheckNetwork()) {
        await client.invalidateQueries({ queryKey: ['shop-overview'] });
        await client.invalidateQueries({ queryKey: ['shop-orders'] });
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title="Quán của bạn" right={<BellButton />} />
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void pull()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
      >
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
    <View style={s.overviewWrap}>
      <View style={s.strip}>
        <AvailabilityCard account={account} isOpen={overview?.restaurant.isOpen} compact />
        <Card style={s.stats}>
          <AppText variant="caption" color={colors.muted}>
            Hôm nay
          </AppText>
          <View accessibilityLiveRegion="polite" style={s.statLine}>
            <AppText
              variant="title"
              color={colors.brand}
              accessibilityLabel={overview ? `${overview.completedToday} đơn hoàn tất` : undefined}
            >
              {overview?.completedToday ?? '—'}
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              hoàn tất
            </AppText>
          </View>
        </Card>
      </View>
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
    </View>
  );
}

const s = StyleSheet.create({
  content: { padding: space.screen, paddingTop: space.xs, gap: space.lg },
  overviewWrap: { gap: space.sm },
  strip: { flexDirection: 'row', gap: space.sm },
  stats: {
    flex: 0.9,
    minHeight: 84,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    justifyContent: 'center',
    gap: 2,
  },
  statLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  group: { gap: space.sm },
});

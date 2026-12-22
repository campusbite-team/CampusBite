import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { recheckNetwork, useIsOnline } from '../../../shared/api/network';
import { useRole } from '../../../stores/role';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import type { ShopOrderAccount } from '../../shop-orders/api/orders';
import { PendingShopOrder } from '../../shop-orders/components/PendingShopOrder';
import { ShopOrderAccess } from '../../shop-orders/components/ShopOrderAccess';
import { useShopCompletedToday } from '../../shop-orders/orderQueries';

/** H01 · Tổng quan quán với đơn chờ mới nhất. */
export default function ShopHomeScreen() {
  const router = useRouter();
  const setRole = useRole((state) => state.setRole);
  return (
    <Screen>
      <ScreenHeader title="Quán của bạn" />
      <ScrollView contentContainerStyle={s.content}>
        <Card style={s.availability}>
          <View style={s.flex}>
            <AppText variant="section">Nhận đơn</AppText>
            <AppText variant="caption" color={colors.muted}>
              Cài đặt nhận đơn chưa khả dụng
            </AppText>
          </View>
          <Switch
            value={false}
            disabled
            accessibilityLabel="Nhận đơn"
            trackColor={{ false: colors.border, true: colors.success }}
            thumbColor={colors.card}
          />
        </Card>
        <ShopOrderAccess>
          {(account) => (
            <>
              <TodayStats account={account} />
              <View style={s.group}>
                <SectionHeader title="Đơn cần xử lý" />
                <PendingShopOrder account={account} />
              </View>
            </>
          )}
        </ShopOrderAccess>
        <Button
          variant="secondary"
          label="Chuyển sang giao diện sinh viên"
          onPress={() => {
            setRole('student');
            router.replace('/student');
          }}
        />
      </ScrollView>
    </Screen>
  );
}

function TodayStats({ account }: { account: ShopOrderAccount }) {
  const query = useShopCompletedToday(account);
  const online = useIsOnline();
  const failure = query.error ? classifyError(query.error) : undefined;
  const completed = failure?.kind === 'auth' ? undefined : query.data;

  async function refresh() {
    if (await recheckNetwork()) await query.refetch();
  }

  return (
    <Card style={s.stats}>
      <AppText variant="caption" color={colors.muted}>
        Hôm nay
      </AppText>
      <View style={s.statRow}>
        <View style={s.stat} accessibilityLiveRegion="polite">
          <AppText
            variant="heading"
            accessibilityLabel={completed === undefined ? undefined : `${completed} đơn hoàn tất`}
          >
            {completed ?? '—'}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            Đơn hoàn tất
          </AppText>
        </View>
        <View style={s.statWide}>
          <AppText variant="heading" color={colors.brand}>
            —
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            Doanh thu
          </AppText>
        </View>
      </View>
      {failure?.kind === 'auth' ? (
        <AppText variant="caption" color={colors.muted}>
          Cần đăng nhập lại để xem số đơn hoàn tất.
        </AppText>
      ) : (
        (!online || failure) && (
          <NoticeCard
            title="Chưa cập nhật được số đơn hoàn tất"
            detail={
              completed === undefined
                ? 'Chạm để thử lại.'
                : 'Đang hiển thị số lần tải trước. Chạm để thử lại.'
            }
            onPress={() => void refresh()}
          />
        )
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  content: { padding: space.screen, paddingTop: space.md, gap: space.lg },
  flex: { flex: 1, gap: space.xs },
  availability: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: 15,
    paddingVertical: 13,
    minHeight: 76,
  },
  stats: { padding: 15, gap: space.md, minHeight: 128 },
  statRow: { flexDirection: 'row', gap: space.md },
  stat: { width: 110 },
  statWide: { flex: 1 },
  group: { gap: space.xs },
});

import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SettingRow } from '../../../shared/ui/SettingRow';
import { confirmSignOut } from '../../auth/confirmSignOut';
import { useCurrentUser } from '../../auth/session';
import { ShopOrderAccess } from '../../shop-orders/components/ShopOrderAccess';
import { useShopOverview } from '../../shop-orders/orderQueries';
import { AvailabilityCard } from '../components/AvailabilityCard';

/** Tài khoản & cài đặt quán, thay thế tab Báo cáo trống trước đây. */
export default function ShopAccountScreen() {
  const router = useRouter();
  const user = useCurrentUser();

  return (
    <Screen>
      <ScreenHeader title="Tài khoản" />
      <ScrollView contentContainerStyle={s.content}>
        <Card style={s.profile}>
          <View style={s.avatar}>
            <Icon name="store" size={26} color={colors.brand} />
          </View>
          <View style={s.flex}>
            <AppText variant="section">{user?.name}</AppText>
            <AppText variant="caption" color={colors.muted}>
              {user?.email}
            </AppText>
            {!!user?.phone && (
              <AppText variant="caption" color={colors.muted}>
                {user.phone}
              </AppText>
            )}
          </View>
        </Card>

        <ShopOrderAccess>
          {(account) => <ShopAvailabilitySection account={account} />}
        </ShopOrderAccess>

        <Card style={s.group}>
          <SettingRow
            grouped
            icon="bell"
            label="Thông báo đơn hàng"
            value="Xem cập nhật và cài đặt thông báo"
            onPress={() => router.navigate('/notifications')}
          />
          <View style={s.hairline} />
          <SettingRow
            grouped
            icon="menu"
            label="Quản lý thực đơn"
            onPress={() => router.navigate('/shop/menu')}
          />
        </Card>

        <Card style={s.group}>
          <SettingRow
            grouped
            tone="danger"
            icon="logout"
            label="Đăng xuất"
            onPress={() => void confirmSignOut()}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
}

function ShopAvailabilitySection({ account }: { account: Parameters<typeof useShopOverview>[0] }) {
  const query = useShopOverview(account);
  return <AvailabilityCard account={account} isOpen={query.data?.restaurant.isOpen} />;
}

const s = StyleSheet.create({
  content: { flexGrow: 1, padding: space.screen, paddingTop: space.xs, gap: space.lg },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: 2 },
  group: { overflow: 'hidden' },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline, marginLeft: 64 },
});

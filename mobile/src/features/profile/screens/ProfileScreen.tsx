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
import { useSelectedPickupName } from '../../pickup/usePickupPoints';

/** S15 · Cá nhân: danh sách nhóm chuẩn mobile, bỏ thẻ giới thiệu thừa. */
export default function ProfileScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const pickupName = useSelectedPickupName();
  return (
    <Screen>
      <ScreenHeader title="Cá nhân" />
      <ScrollView contentContainerStyle={s.content}>
        <Card style={s.profile}>
          <View style={s.avatar}>
            <Icon name="user" size={26} color={colors.brand} />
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

        <Card style={s.group}>
          <SettingRow
            grouped
            icon="pin"
            label="Điểm nhận mặc định"
            value={pickupName ?? 'Chưa chọn'}
            onPress={() => router.push('/pickup')}
          />
          <View style={s.hairline} />
          <SettingRow
            grouped
            icon="orders"
            label="Đơn hàng của tôi"
            onPress={() => router.navigate('/student/orders')}
          />
          <View style={s.hairline} />
          <SettingRow
            grouped
            icon="bell"
            label="Thông báo đơn hàng"
            value="Xem cập nhật và cài đặt thông báo"
            onPress={() => router.navigate('/notifications')}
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

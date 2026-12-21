import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRole } from '../../../stores/role';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SettingRow } from '../../../shared/ui/SettingRow';
import { InboxLink } from '../../notifications/InboxLink';
import { useOrderSession } from '../../orders/session';
import { useSelectedPickupName } from '../../pickup/usePickupPoints';

/** S15 · Cá nhân. Thông tin tài khoản thật lấy từ GET /me khi có đăng nhập (#23). */
export default function ProfileScreen() {
  const signedIn = useOrderSession((s) => s.actor?.user.role === 'STUDENT');
  const router = useRouter();
  const setRole = useRole((state) => state.setRole);
  const pickupName = useSelectedPickupName();
  return (
    <Screen>
      <ScreenHeader title="Cá nhân" />
      <ScrollView contentContainerStyle={s.content}>
        <Card style={s.profile}>
          <View style={s.avatar}>
            <Icon name="user" size={28} />
          </View>
          <View style={s.flex}>
            <AppText variant="section">
              {signedIn ? 'Tài khoản sinh viên' : 'Bạn chưa đăng nhập'}
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              {signedIn
                ? 'Xem đơn hàng và thông báo của bạn'
                : 'Đăng nhập để lưu đơn hàng và điểm nhận'}
            </AppText>
          </View>
        </Card>
        <InboxLink />
        <View style={s.group}>
          <SettingRow
            icon="pin"
            label="Điểm nhận mặc định"
            value={pickupName ?? 'Chưa chọn'}
            onPress={() => router.push('/pickup')}
          />
          <SettingRow
            icon="orders"
            label="Đơn hàng của tôi"
            onPress={() => router.navigate('/student/orders')}
          />
        </View>
        <NoticeCard
          title="Dành cho sinh viên Làng Đại học"
          detail="Nhận món tại điểm hẹn cố định để quán dễ giao và bạn dễ theo dõi."
        />
        <View style={s.spacer} />
        <Button
          variant="secondary"
          label="Chuyển sang giao diện quán"
          onPress={() => {
            setRole('shop');
            router.replace('/shop');
          }}
        />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, padding: space.screen, paddingTop: space.md, gap: space.xl },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: 15,
    minHeight: 112,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: space.xs },
  group: { gap: space.lg },
  spacer: { flexGrow: 1 },
});

import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { StateView } from '../../../shared/ui/StateView';
import { confirmSignOut } from '../../auth/confirmSignOut';
import { useCurrentUser } from '../../auth/session';
import { InboxLink } from '../../notifications/InboxLink';

/**
 * H01 · Tổng quan quán. Chỉ dựng bố cục: GET /shops/me và /shops/me/orders nối dữ liệu ở #21/#27.
 * Không hiện số liệu giả.
 */
export default function ShopHomeScreen() {
  const user = useCurrentUser();
  return (
    <Screen>
      <ScreenHeader title="Quán của bạn" />
      <ScrollView contentContainerStyle={s.content}>
        <Card style={s.availability}>
          <View style={s.flex}>
            <AppText variant="section">Nhận đơn</AppText>
            <AppText variant="caption" color={colors.muted}>
              Mở hoặc tạm dừng nhận đơn mới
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
        <InboxLink />
        <Card style={s.stats}>
          <AppText variant="caption" color={colors.muted}>
            Hôm nay
          </AppText>
          <View style={s.statRow}>
            <View style={s.stat}>
              <AppText variant="heading">—</AppText>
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
        </Card>
        <NoticeCard
          icon="store"
          title={user ? `Đang đăng nhập: ${user.name}` : 'Tài khoản quán'}
          detail="Đơn mới và doanh thu hôm nay sẽ hiện ở đây khi quán bắt đầu nhận đơn."
        />
        <View style={s.group}>
          <SectionHeader title="Đơn cần xử lý" />
          <StateView
            state="empty"
            icon="orders"
            title="Chưa có đơn chờ"
            detail="Đơn mới từ sinh viên sẽ hiện ở đây để bạn xác nhận."
          />
        </View>
        <Button variant="secondary" label="Đổi tài khoản" onPress={() => void confirmSignOut()} />
      </ScrollView>
    </Screen>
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

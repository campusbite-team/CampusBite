import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useRole } from '../../../stores/role';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../../shared/ui/SectionHeader';
import { PendingShopOrder } from '../../shop-orders/components/PendingShopOrder';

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
        <View style={s.group}>
          <SectionHeader title="Đơn cần xử lý" />
          <PendingShopOrder />
        </View>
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

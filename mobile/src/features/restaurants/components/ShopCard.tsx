import { StyleSheet, View } from 'react-native';
import { formatVnd } from '../../../shared/format';
import { colors, radius, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import type { Restaurant } from '../model';

/** CB/Card/Shop. Chỉ hiện trường có trong contract; đánh giá, khoảng cách, giá từ chưa có API. */
export function ShopCard({ item, onPress }: { item: Restaurant; onPress: () => void }) {
  const fee = item.deliveryFee === 0 ? 'Miễn phí giao' : `Phí giao ${formatVnd(item.deliveryFee)}`;
  return (
    <Card
      onPress={onPress}
      style={s.card}
      accessibilityLabel={`${item.name}, ${item.isOpen ? 'đang nhận đơn' : 'tạm đóng'}`}
      accessibilityHint="Mở thực đơn của quán"
    >
      <RemoteImage uri={item.imageUrl} style={s.media} fallbackIcon="store" dimmed={!item.isOpen} />
      <View style={s.body}>
        <AppText variant="section" numberOfLines={1}>
          {item.name}
        </AppText>
        <AppText variant="caption" color={colors.muted} numberOfLines={2}>
          {item.address}
        </AppText>
        <View style={s.meta}>
          <View style={[s.pill, item.isOpen ? s.pillOpen : s.pillClosed]}>
            <AppText variant="captionStrong" color={item.isOpen ? colors.success : colors.muted}>
              {item.isOpen ? 'Đang nhận đơn' : 'Tạm đóng'}
            </AppText>
          </View>
          <AppText variant="caption" color={colors.muted}>
            {fee}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', padding: space.md, gap: space.md, minHeight: 108 },
  media: { width: 84, height: 84, borderRadius: radius.chip },
  body: { flex: 1, gap: 3 },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 'auto',
    columnGap: space.sm,
    rowGap: space.xs,
  },
  pill: {
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  pillOpen: { backgroundColor: colors.successSoft },
  pillClosed: { backgroundColor: colors.subtle },
});

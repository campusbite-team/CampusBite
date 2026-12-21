import { StyleSheet, View } from 'react-native';
import { formatVnd } from '../../../shared/format';
import { colors, space } from '../../../shared/theme';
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
          <AppText variant="captionStrong" color={item.isOpen ? colors.success : colors.muted}>
            {item.isOpen ? 'Đang nhận đơn' : 'Tạm đóng'}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            {fee}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', padding: 11, gap: space.md, minHeight: 108 },
  media: { width: 84, height: 84, borderRadius: 12 },
  body: { flex: 1, gap: 2 },
  // Hàng hẹp thì phí giao xuống dòng, không cắt mất số tiền.
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 'auto',
    columnGap: space.md,
  },
});

import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { formatVnd } from '../../../shared/format';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import type { Restaurant } from '../model';

const fallback = require('../../../../assets/images/shop-fallback.jpg');

/** CB/Card/Shop. Chỉ hiện trường có trong contract; đánh giá, khoảng cách, giá từ chưa có API. */
export function ShopCard({ item }: { item: Restaurant }) {
  const [broken, setBroken] = useState(false);
  const fee = item.deliveryFee === 0 ? 'Miễn phí giao' : `Phí giao ${formatVnd(item.deliveryFee)}`;
  return (
    <Card
      style={s.card}
      accessibilityLabel={`${item.name}, ${item.isOpen ? 'đang nhận đơn' : 'tạm đóng'}`}
    >
      <Image
        source={broken ? fallback : { uri: item.imageUrl }}
        onError={() => setBroken(true)}
        style={[s.media, !item.isOpen && s.dim]}
        accessibilityIgnoresInvertColors
      />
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
  media: { width: 84, height: 84, borderRadius: 12, backgroundColor: colors.cream },
  dim: { opacity: 0.5 },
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

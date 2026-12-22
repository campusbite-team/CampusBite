import { Pressable, StyleSheet, View } from 'react-native';
import { formatVnd } from '../../../shared/format';
import { colors, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import type { Dish } from '../model';

type Props = {
  item: Dish;
  /** Quán đang mở. Quán đóng vẫn xem được món nhưng không có nút thêm. */
  shopOpen: boolean;
  inCart: number;
  onOpen: () => void;
  onQuickAdd: () => void;
};

/** CB/Card/Menu và CB/Card/Menu Sold out. */
export function DishCard({ item, shopOpen, inCart, onOpen, onQuickAdd }: Props) {
  const soldOut = !item.isAvailable;
  const status = soldOut ? 'đã hết' : shopOpen ? 'còn món' : 'quán đang đóng';
  const canAdd = !soldOut && shopOpen;
  const addLabel = `Thêm một ${item.name} vào giỏ`;
  const cartNote = inCart > 0 && !soldOut ? `, đã có ${inCart} trong giỏ` : '';
  return (
    // Thẻ là một nút nên trình đọc màn hình không vào được nút "+" bên trong.
    // Đưa thao tác thêm nhanh lên thẻ để VoiceOver/TalkBack vẫn dùng được.
    <Card
      onPress={onOpen}
      accessibilityLabel={`${item.name}, ${formatVnd(item.price)}, ${status}${cartNote}`}
      accessibilityHint="Mở chi tiết món"
      accessibilityActions={canAdd ? [{ name: 'quickAdd', label: addLabel }] : undefined}
      onAccessibilityAction={(event) => {
        if (canAdd && event.nativeEvent.actionName === 'quickAdd') onQuickAdd();
      }}
      style={s.card}
    >
      <RemoteImage uri={item.imageUrl} style={s.media} dimmed={soldOut} />
      <View style={s.body}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {item.name}
        </AppText>
        {soldOut ? (
          <AppText variant="caption" color={colors.danger}>
            Tạm hết hôm nay
          </AppText>
        ) : (
          !!item.description && (
            <AppText variant="caption" color={colors.muted} numberOfLines={2}>
              {item.description}
            </AppText>
          )
        )}
        {inCart > 0 && !soldOut && (
          <AppText variant="captionStrong" color={colors.brand}>
            Đã có {inCart} trong giỏ
          </AppText>
        )}
        <View style={s.footer}>
          <AppText variant="section" color={soldOut ? colors.muted : colors.ink} style={s.price}>
            {formatVnd(item.price)}
          </AppText>
          {soldOut ? (
            <AppText variant="captionStrong" color={colors.danger}>
              Hết món
            </AppText>
          ) : (
            shopOpen && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={addLabel}
                onPress={onQuickAdd}
                hitSlop={4}
                style={({ pressed }) => [s.add, pressed && s.pressed]}
              >
                <Icon name="plus" size={20} color={colors.onBrand} />
              </Pressable>
            )
          )}
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', padding: 11, gap: space.md, minHeight: 116 },
  media: { width: 92, height: 92, borderRadius: 12 },
  body: { flex: 1, gap: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', marginTop: 'auto', gap: space.sm },
  price: { flex: 1 },
  add: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: 12,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});

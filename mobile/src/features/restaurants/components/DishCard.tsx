import { Pressable, StyleSheet, View } from 'react-native';
import { formatVnd } from '../../../shared/format';
import { colors, radius, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { QuantityStepper } from '../../../shared/ui/QuantityStepper';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import { MAX_QUANTITY } from '../../../stores/cart';
import type { Dish } from '../model';

type Props = {
  item: Dish;
  /** Quán đang mở. Quán đóng vẫn xem được món nhưng không có nút thêm. */
  shopOpen: boolean;
  inCart: number;
  onOpen: () => void;
  onQuickAdd: () => void;
  onSetQuantity: (quantity: number) => void;
  onRemove: () => void;
};

/** CB/Card/Menu: hỗ trợ tăng/giảm số lượng trực tiếp (- n +) khi món đã có trong giỏ. */
export function DishCard({
  item,
  shopOpen,
  inCart,
  onOpen,
  onQuickAdd,
  onSetQuantity,
  onRemove,
}: Props) {
  const soldOut = !item.isAvailable;
  const status = soldOut ? 'đã hết' : shopOpen ? 'còn món' : 'quán đang đóng';
  const canAdd = !soldOut && shopOpen;
  const addLabel = `Thêm một ${item.name} vào giỏ`;
  const cartNote = inCart > 0 && !soldOut ? `, đã có ${inCart} trong giỏ` : '';
  return (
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
        <View style={s.footer}>
          <AppText variant="section" color={soldOut ? colors.muted : colors.ink} style={s.price}>
            {formatVnd(item.price)}
          </AppText>
          {soldOut ? (
            <AppText variant="captionStrong" color={colors.danger}>
              Hết món
            </AppText>
          ) : (
            shopOpen &&
            (inCart > 0 ? (
              <QuantityStepper
                compact
                value={inCart}
                min={1}
                max={MAX_QUANTITY}
                onChange={onSetQuantity}
                onRemove={onRemove}
                label={item.name}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={addLabel}
                hitSlop={6}
                onPress={onQuickAdd}
                style={({ pressed }) => [s.add, pressed && s.pressed]}
              >
                <Icon name="plus" size={18} color={colors.onBrand} />
              </Pressable>
            ))
          )}
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', padding: space.md, gap: space.md, minHeight: 112 },
  media: { width: 88, height: 88, borderRadius: radius.chip },
  body: { flex: 1, gap: 3 },
  footer: { flexDirection: 'row', alignItems: 'center', marginTop: 'auto', gap: space.sm },
  price: { flex: 1 },
  add: {
    width: Math.max(36, touchTarget - 12),
    height: Math.max(36, touchTarget - 12),
    borderRadius: 10,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});

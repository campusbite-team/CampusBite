import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatVnd } from '../../../shared/format';
import { colors, radius, shadows, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Icon } from '../../../shared/ui/Icon';
import { cartTotals, useCart } from '../../../stores/cart';

/**
 * Thanh nổi "Xem giỏ hàng" kiểu GrabFood/ShopeeFood.
 * Truyền `safeBottom` khi màn hình không có thanh tab bên dưới (Chi tiết quán).
 */
export function CartBar({ shopId, safeBottom = false }: { shopId?: string; safeBottom?: boolean }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const shop = useCart((state) => state.shop);
  const lines = useCart((state) => state.lines);
  if (!shop || lines.length === 0 || (shopId && shop.id !== shopId)) return null;
  const { count, subtotal } = cartTotals({ shop, lines });
  return (
    <View style={[s.wrap, safeBottom && { paddingBottom: Math.max(bottom, space.sm) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Xem giỏ hàng, ${count} món, tạm tính ${formatVnd(subtotal)}`}
        android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
        onPress={() => router.push('/cart')}
        style={({ pressed }) => [s.pill, pressed && s.pressed]}
      >
        <View style={s.left}>
          <View style={s.badge}>
            <AppText variant="captionStrong" color={colors.brand}>
              {count}
            </AppText>
          </View>
          <Icon name="cart" size={18} color={colors.onBrand} />
          <AppText variant="button" color={colors.onBrand} numberOfLines={1}>
            Xem giỏ hàng
          </AppText>
        </View>
        <AppText variant="button" color={colors.onBrand}>
          {formatVnd(subtotal)}
        </AppText>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    paddingHorizontal: space.screen,
    paddingTop: space.xs,
    paddingBottom: space.sm,
    backgroundColor: colors.canvas,
  },
  pill: {
    minHeight: Math.max(52, touchTarget),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.card,
    backgroundColor: colors.brand,
    overflow: 'hidden',
    ...shadows.fab,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flex: 1 },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  pressed: { opacity: 0.9 },
});

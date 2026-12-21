import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { cartTotals, useCart } from '../../../stores/cart';
import { formatVnd } from '../../../shared/format';
import { colors, space } from '../../../shared/theme';
import { Button } from '../../../shared/ui/Button';

/** Nút "Xem giỏ" ở đáy màn chi tiết quán; chỉ hiện khi giỏ có món của chính quán này. */
export function CartBar({ shopId }: { shopId: string }) {
  const router = useRouter();
  const shop = useCart((state) => state.shop);
  const lines = useCart((state) => state.lines);
  if (shop?.id !== shopId || lines.length === 0) return null;
  const { count, subtotal } = cartTotals({ shop, lines });
  return (
    <View style={s.bar}>
      <Button
        label={`Xem giỏ · ${count} món · ${formatVnd(subtotal)}`}
        onPress={() => router.push('/cart')}
      />
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    paddingBottom: space.sm,
    backgroundColor: colors.canvas,
  },
});

import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { formatVnd } from '../../shared/format';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { NoticeCard } from '../../shared/ui/NoticeCard';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../shared/ui/SectionHeader';
import { StateView } from '../../shared/ui/StateView';
import { confirmAction } from '../../shared/ui/dialog';
import { cartTotals, useCart } from '../../stores/cart';
import { dishHref, shopHref } from '../restaurants/routes';

/**
 * Xem nhanh giỏ để kiểm tra món, số lượng và ghi chú đã chuyển đúng.
 * Sửa giỏ, chọn điểm nhận và thanh toán (S05, S06) làm ở #20 và sẽ thay màn này.
 */
export default function CartPreviewScreen() {
  const router = useRouter();
  const shop = useCart((state) => state.shop);
  const lines = useCart((state) => state.lines);
  const clear = useCart((state) => state.clear);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  if (!shop || lines.length === 0) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ScreenHeader title="Giỏ hàng" onBack={goBack} />
        <View style={s.center}>
          <StateView
            state="empty"
            icon="cart"
            title="Giỏ hàng trống"
            detail="Chọn món từ một quán để bắt đầu đặt."
            action={{ label: 'Khám phá quán', onPress: () => router.replace('/student') }}
          />
        </View>
      </Screen>
    );
  }

  const { count, subtotal } = cartTotals({ shop, lines });
  const soldOut = lines.filter((line) => line.soldOut).length;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Giỏ hàng" onBack={goBack} />
      <FlatList
        data={lines}
        keyExtractor={(line) => line.dishId}
        ListHeaderComponent={
          <View style={s.header}>
            <SectionHeader
              title={shop.name}
              action={{ label: 'Thêm món', onPress: () => router.dismissTo(shopHref(shop.id)) }}
            />
            {soldOut > 0 && (
              <NoticeCard
                title="Giỏ hàng đã thay đổi"
                detail={`${soldOut} món vừa hết. Mở món để bỏ khỏi giỏ trước khi đặt.`}
              />
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => router.dismissTo(dishHref(shop.id, item.dishId))}
            accessibilityHint="Sửa số lượng hoặc ghi chú"
            style={s.line}
          >
            <View style={s.lineText}>
              <AppText variant="bodyStrong">
                {item.quantity} × {item.name}
              </AppText>
              {!!item.note && (
                <AppText variant="caption" color={colors.muted}>
                  Ghi chú: {item.note}
                </AppText>
              )}
              {item.soldOut && (
                <AppText variant="captionStrong" color={colors.danger}>
                  Hết món
                </AppText>
              )}
            </View>
            <AppText variant="bodyStrong">{formatVnd(item.quantity * item.unitPrice)}</AppText>
          </Card>
        )}
        ListFooterComponent={
          <View style={s.footer}>
            <View style={s.total}>
              <AppText color={colors.muted}>Tạm tính · {count} món</AppText>
              <AppText variant="section">{formatVnd(subtotal)}</AppText>
            </View>
            <AppText variant="caption" color={colors.muted}>
              Phí giao và tổng cuối cùng được quán xác nhận ở bước đặt món.
            </AppText>
          </View>
        }
        contentContainerStyle={s.content}
      />
      <View style={s.actions}>
        <Button
          label="Xoá giỏ"
          variant="secondary"
          onPress={async () => {
            const agreed = await confirmAction({
              title: 'Xoá giỏ hàng?',
              message: `Bỏ ${count} món của ${shop.name} khỏi giỏ.`,
              confirm: 'Xoá giỏ',
            });
            if (agreed) clear();
          }}
        />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.md },
  header: { gap: space.md, paddingTop: space.sm },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    padding: space.lg,
  },
  lineText: { flex: 1, gap: space.xs },
  footer: { gap: space.sm, paddingTop: space.sm },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { paddingHorizontal: space.screen, paddingTop: space.md, paddingBottom: space.sm },
});

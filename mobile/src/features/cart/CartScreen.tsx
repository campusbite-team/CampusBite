import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { recheckNetwork } from '../../shared/api/network';
import { screenState } from '../../shared/api/queryState';
import { formatVnd } from '../../shared/format';
import { colors, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { NoticeCard } from '../../shared/ui/NoticeCard';
import { QuantityStepper } from '../../shared/ui/QuantityStepper';
import { RemoteImage } from '../../shared/ui/RemoteImage';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../shared/ui/SectionHeader';
import { StateView } from '../../shared/ui/StateView';
import { confirmAction } from '../../shared/ui/dialog';
import {
  MAX_QUANTITY,
  cartBlocker,
  orderTotals,
  toOrderLines,
  useCart,
  type CartLine,
  type CartShop,
} from '../../stores/cart';
import { useOrderAttempt } from '../../stores/attempt';
import { usePickupSelection } from '../../stores/pickup';
import { sameIntent } from '../checkout/placement';
import { PickupSelector } from '../pickup/PickupSelector';
import { usePickup, usePickupPoints } from '../pickup/usePickupPoints';
import { editDishHref, shopHref } from '../restaurants/routes';
import { useMenu, useRestaurant } from '../restaurants/useRestaurants';

/** S05 · Giỏ hàng và S17 · Giỏ trống. */
export default function CartScreen() {
  const router = useRouter();
  const shop = useCart((state) => state.shop);
  const lines = useCart((state) => state.lines);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Giỏ hàng" onBack={goBack} />
      {shop && lines.length > 0 ? (
        <CartContent key={shop.id} shop={shop} lines={lines} />
      ) : (
        <View style={s.center}>
          <StateView
            state="empty"
            icon="cart"
            title="Giỏ hàng đang trống"
            detail="Chọn một quán gần bạn để thêm món nhé."
            action={{
              label: 'Khám phá quán gần bạn',
              onPress: () => router.dismissTo('/student'),
            }}
          />
        </View>
      )}
    </Screen>
  );
}

function CartContent({ shop, lines }: { shop: CartShop; lines: CartLine[] }) {
  const router = useRouter();
  const clear = useCart((state) => state.clear);
  const attempt = useOrderAttempt((state) => state.attempt);
  const selectedId = usePickupSelection((state) => state.selectedId);
  // Giỏ còn nguyên như lúc gửi thì gửi lại được để biết kết quả; đã sửa thì phải xem danh sách đơn.
  const resendable =
    !!attempt &&
    sameIntent(attempt.body, {
      ...attempt.body,
      pickupPointId: selectedId ?? '',
      items: toOrderLines({ shop, lines }),
    });
  // Mở giỏ là tải lại quán và thực đơn, để giỏ đã lưu từ hôm trước hiện đúng giá, phí và món đã hết.
  const shopQuery = useRestaurant(shop.id);
  const menuQuery = useMenu(shop.id);
  const pickupQuery = usePickupPoints();
  const pickup = usePickup();
  const info = screenState(shopQuery);

  const gone = info.kind === 'failure' && info.failure.status === 404;
  const shopOpen = info.kind === 'ready' ? info.data.isOpen : !gone;
  const fee = info.kind === 'ready' ? info.data.deliveryFee : undefined;
  const { count, subtotal, deliveryFee, total } = orderTotals({ shop, lines }, fee ?? 0);
  const soldOut = lines.filter((line) => line.soldOut).length;
  const blocker = cartBlocker({ shop, lines }, { shopOpen, pickupReady: pickup.kind === 'ready' });
  // Giá, phí và danh sách điểm nhận chưa tải được thì chưa cho đặt, tránh báo sai số tiền.
  const failed =
    !gone &&
    (shopQuery.isError ||
      menuQuery.isError ||
      (pickup.kind === 'unknown' && pickupQuery.isError) ||
      [shopQuery, menuQuery].some((query) => query.fetchStatus === 'paused'));
  const checking =
    !failed && (info.kind === 'loading' || menuQuery.isPending || pickup.kind === 'unknown');

  // Quay lại từ thanh toán hoặc chọn điểm nhận thì tải lại giá, phí và giờ mở; lần mở đầu đã tự tải.
  const { refetch: refetchShop } = shopQuery;
  const { refetch: refetchMenu } = menuQuery;
  const focusedOnce = useRef(false);
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      if (focusedOnce.current) {
        void refetchShop();
        void refetchMenu();
      }
      focusedOnce.current = true;
    }, [refetchShop, refetchMenu]),
  );

  async function retry() {
    if (!(await recheckNetwork())) return;
    void shopQuery.refetch();
    void menuQuery.refetch();
    void pickupQuery.refetch();
  }

  async function confirmClear() {
    const agreed = await confirmAction({
      title: 'Xóa giỏ hàng?',
      message: `Bỏ ${count} món của ${shop.name} khỏi giỏ.`,
      confirm: 'Xóa giỏ',
    });
    if (agreed) clear();
  }

  // Chạm hai lần liền chỉ mở một màn.
  function open(href: Href) {
    if (leaving.current) return;
    leaving.current = true;
    router.push(href);
  }

  const next =
    blocker === 'pickup'
      ? { label: 'Chọn điểm nhận', onPress: () => open('/pickup') }
      : { label: `Tiếp tục · ${formatVnd(total)}`, onPress: () => open('/checkout') };
  const blocked =
    failed || checking || blocker === 'closed' || blocker === 'sold-out' || fee === undefined;

  return (
    <>
      <FlatList
        data={lines}
        keyExtractor={(line) => line.dishId}
        renderItem={({ item }) => <LineCard shopId={shop.id} line={item} />}
        ListHeaderComponent={
          <View style={s.header}>
            <SectionHeader
              title={shop.name}
              action={{ label: 'Thêm món', onPress: () => router.dismissTo(shopHref(shop.id)) }}
            />
            {attempt?.body.restaurantId === shop.id && (
              <NoticeCard
                icon="offline"
                title="Lần đặt trước chưa rõ kết quả"
                detail="Đơn có thể đã được tạo. Chạm để kiểm tra trước khi đặt lại."
                onPress={() =>
                  resendable ? router.push('/checkout') : router.dismissTo('/student/orders')
                }
              />
            )}
            {!shopOpen && (
              <NoticeCard
                icon="store"
                title={gone ? 'Quán không còn trên CampusBite' : 'Quán đang tạm đóng'}
                detail={
                  gone
                    ? 'Xóa giỏ và chọn quán khác để đặt món.'
                    : 'Giỏ vẫn được giữ. Bạn đặt được khi quán mở lại.'
                }
              />
            )}
            {soldOut > 0 && (
              <NoticeCard
                title="Giỏ hàng đã thay đổi"
                detail={`${soldOut} món vừa hết. Xóa món đó để đặt các món còn lại.`}
              />
            )}
            {failed && (
              <NoticeCard
                icon="offline"
                title="Chưa kiểm tra được giá mới nhất"
                detail="Giỏ vẫn được giữ. Chạm để thử lại."
                onPress={() => void retry()}
              />
            )}
          </View>
        }
        ListFooterComponent={
          <View style={s.footer}>
            <PickupSelector />
            {pickup.kind === 'gone' && (
              <AppText variant="caption" color={colors.danger} accessibilityLiveRegion="polite">
                Điểm nhận đã lưu không còn phục vụ. Bạn chọn điểm khác nhé.
              </AppText>
            )}
            <Card style={s.summary}>
              <SummaryRow label={`Tạm tính (${count} món)`} value={formatVnd(subtotal)} />
              <SummaryRow
                label="Phí giao đến điểm hẹn"
                value={
                  fee === undefined ? '—' : deliveryFee === 0 ? 'Miễn phí' : formatVnd(deliveryFee)
                }
              />
              <View style={s.divider} />
              <View style={s.row}>
                <AppText variant="section" style={s.shrink}>
                  Tổng thanh toán
                </AppText>
                <AppText variant="title" color={colors.brand}>
                  {fee === undefined ? '—' : formatVnd(total)}
                </AppText>
              </View>
            </Card>
            <View style={s.row}>
              <AppText variant="caption" color={colors.muted} style={s.flex}>
                Một giỏ hàng chỉ gồm món từ một quán.
              </AppText>
              <TextAction label="Xóa giỏ" color={colors.danger} onPress={confirmClear} />
            </View>
          </View>
        }
        contentContainerStyle={s.content}
      />
      <View style={s.actions}>
        <Button {...next} disabled={blocked} loading={checking} />
      </View>
    </>
  );
}

function LineCard({ shopId, line }: { shopId: string; line: CartLine }) {
  const router = useRouter();
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);

  async function confirmRemove() {
    const agreed = await confirmAction({
      title: 'Xóa món?',
      message: `Bỏ ${line.name} khỏi giỏ.`,
      confirm: 'Xóa món',
    });
    if (agreed) remove(line.dishId);
  }

  return (
    <Card style={s.line}>
      <View style={s.lineTop}>
        <RemoteImage uri={line.imageUrl} style={s.media} dimmed={line.soldOut} />
        <View style={s.lineText}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {line.name}
          </AppText>
          <AppText variant="caption" color={colors.muted} numberOfLines={2}>
            {line.note ?? 'Không ghi chú'}
          </AppText>
          <AppText variant="bodyStrong" color={line.soldOut ? colors.muted : colors.ink}>
            {formatVnd(line.unitPrice)}
          </AppText>
        </View>
      </View>
      <View style={s.lineActions}>
        {!line.soldOut && (
          <TextAction
            label="Sửa món"
            hint={line.name}
            onPress={() => router.dismissTo(editDishHref(shopId, line.dishId) as Href)}
          />
        )}
        <TextAction label="Xóa" hint={line.name} color={colors.danger} onPress={confirmRemove} />
        <View style={s.flex} />
        {line.soldOut ? (
          <AppText variant="bodyStrong" color={colors.danger}>
            Hết món
          </AppText>
        ) : (
          <QuantityStepper
            value={line.quantity}
            min={1}
            max={MAX_QUANTITY}
            onChange={(quantity) => setQuantity(line.dishId, quantity)}
            label={line.name}
          />
        )}
      </View>
    </Card>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <AppText color={colors.muted} style={s.shrink}>
        {label}
      </AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

type TextActionProps = { label: string; hint?: string; color?: string; onPress: () => void };

function TextAction({ label, hint, color = colors.brand, onPress }: TextActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label} ${hint}` : label}
      onPress={onPress}
      hitSlop={{ left: space.xs, right: space.xs }}
      style={({ pressed }) => [s.textAction, pressed && s.pressed]}
    >
      <AppText variant="captionStrong" color={color}>
        {label}
      </AppText>
    </Pressable>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  flex: { flex: 1 },
  // Cỡ chữ lớn: nhãn xuống dòng để số tiền luôn nằm trong thẻ.
  shrink: { flexShrink: 1 },
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.md },
  header: { gap: space.md, paddingTop: space.sm },
  line: { padding: 11, gap: space.xs },
  lineTop: { flexDirection: 'row', gap: space.md },
  media: { width: 76, height: 76, borderRadius: 12 },
  lineText: { flex: 1, gap: space.xs },
  lineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    gap: space.md,
  },
  textAction: { minHeight: touchTarget, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  footer: { gap: space.md, paddingTop: space.sm },
  summary: { padding: space.lg, gap: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  divider: { height: 1, backgroundColor: colors.border },
  actions: { paddingHorizontal: space.screen, paddingTop: space.md, paddingBottom: space.sm },
});

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { recheckNetwork, useIsOnline } from '../../shared/api/network';
import { screenState } from '../../shared/api/queryState';
import { formatVnd } from '../../shared/format';
import { paymentMethodLabels } from '../../shared/orderTerms';
import { colors, radius, shadows, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Icon } from '../../shared/ui/Icon';
import { NoticeCard } from '../../shared/ui/NoticeCard';
import { QuantityStepper } from '../../shared/ui/QuantityStepper';
import { RemoteImage } from '../../shared/ui/RemoteImage';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../shared/ui/SectionHeader';
import { StateView } from '../../shared/ui/StateView';
import { TextField } from '../../shared/ui/TextField';
import { showToast } from '../../shared/ui/Toast';
import { confirmAction } from '../../shared/ui/dialog';
import type { PaymentMethod } from '../../stores/attempt';
import { useOrderAttempt } from '../../stores/attempt';
import {
  MAX_NOTE,
  MAX_QUANTITY,
  cartBlocker,
  orderTotals,
  toOrderLines,
  useCart,
  type CartLine,
  type CartShop,
} from '../../stores/cart';
import { usePickupSelection } from '../../stores/pickup';
import type { User } from '../auth/model';
import { useCurrentUser } from '../auth/session';
import { rejectionMessage, sameIntent } from '../checkout/placement';
import { useCheckout } from '../checkout/useCheckout';
import type { Order } from '../orders/model';
import { usePickup, usePickupPoints } from '../pickup/usePickupPoints';
import { editDishHref, shopHref } from '../restaurants/routes';
import { useMenu, useRestaurant } from '../restaurants/useRestaurants';

/** S05 + S06 · Màn Xác nhận đơn hợp nhất (giỏ hàng, điểm nhận, thanh toán và đặt đơn). */
export default function CartScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const shop = useCart((state) => state.shop);
  const lines = useCart((state) => state.lines);
  const clear = useCart((state) => state.clear);
  const [placed, setPlaced] = useState(false);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  function openOrder(order: Order) {
    setPlaced(true);
    clear();
    router.dismissTo('/student/orders');
    router.push({ pathname: '/orders/[id]', params: { id: order.id } });
  }

  if (user && shop && lines.length > 0 && !placed) {
    return (
      <ConfirmOrderContent
        key={`${user.id}:${shop.id}`}
        user={user}
        shop={shop}
        lines={lines}
        onPlaced={openOrder}
      />
    );
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Xác nhận đơn" onBack={placed ? undefined : goBack} />
      <View style={s.center}>
        {placed ? (
          <StateView state="loading" label="Đang mở đơn hàng…" />
        ) : (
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
        )}
      </View>
    </Screen>
  );
}

function ConfirmOrderContent({
  user,
  shop,
  lines,
  onPlaced,
}: {
  user: User;
  shop: CartShop;
  lines: CartLine[];
  onPlaced: (order: Order) => void;
}) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const online = useIsOnline();
  const clear = useCart((state) => state.clear);
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);
  const add = useCart((state) => state.add);
  const attempt = useOrderAttempt((state) => state.attempt);
  const selectedId = usePickupSelection((state) => state.selectedId);

  const shopQuery = useRestaurant(shop.id);
  const menuQuery = useMenu(shop.id);
  const pickupQuery = usePickupPoints();
  const pickup = usePickup();
  const info = screenState(shopQuery);

  const gone = info.kind === 'failure' && info.failure.status === 404;
  const shopOpen = info.kind === 'ready' ? info.data.isOpen : !gone;
  const fee = info.kind === 'ready' ? info.data.deliveryFee : undefined;
  const pickupId = pickup.kind === 'ready' ? pickup.point.id : null;

  const checkout = useCheckout({
    userId: user.id,
    cart: { shop, lines },
    pickupId,
    onPlaced,
  });
  const { quote, sending, rejection, soldOut, paymentMethod } = checkout;

  const resendable =
    !!attempt &&
    sameIntent(attempt.body, {
      ...attempt.body,
      pickupPointId: selectedId ?? '',
      items: toOrderLines({ shop, lines }),
    });

  const { refetch: refetchShop } = shopQuery;
  const { refetch: refetchMenu } = menuQuery;
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) {
        void refetchShop();
        void refetchMenu();
      }
      focusedOnce.current = true;
    }, [refetchShop, refetchMenu]),
  );

  // Đang gửi đơn thì giữ nguyên màn hình để hiển thị kết quả rõ ràng.
  useEffect(() => {
    if (!sending) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [sending]);

  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const blocker = cartBlocker({ shop, lines }, { shopOpen, pickupReady: pickup.kind === 'ready' });
  const localTotals = orderTotals({ shop, lines }, fee ?? 0);
  const count = quote.data
    ? quote.data.items.reduce((sum, line) => sum + line.quantity, 0)
    : localTotals.count;
  const subtotal = quote.data?.subtotal ?? localTotals.subtotal;
  const deliveryFee =
    quote.data?.deliveryFee ?? (fee !== undefined ? localTotals.deliveryFee : undefined);
  const total = quote.data?.total ?? (fee !== undefined ? localTotals.total : undefined);

  const message = rejection && rejectionMessage(rejection);
  const syncFailed =
    !gone &&
    !message &&
    (shopQuery.isError ||
      menuQuery.isError ||
      (pickup.kind === 'unknown' && pickupQuery.isError) ||
      quote.isError ||
      quote.isPaused ||
      !online ||
      [shopQuery, menuQuery].some((q) => q.fetchStatus === 'paused'));
  const checking =
    !syncFailed &&
    (info.kind === 'loading' ||
      menuQuery.isPending ||
      pickup.kind === 'unknown' ||
      quote.isFetching);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  async function retry() {
    if (!(await recheckNetwork())) return;
    void shopQuery.refetch();
    void menuQuery.refetch();
    void pickupQuery.refetch();
    if (pickupId && soldOut.length === 0) void quote.refetch();
  }

  async function confirmClear() {
    const agreed = await confirmAction({
      title: 'Xóa giỏ hàng?',
      message: `Bỏ ${count} món của ${shop.name} khỏi giỏ.`,
      confirm: 'Xóa giỏ',
    });
    if (agreed) clear();
  }

  function removeLine(line: CartLine) {
    remove(line.dishId);
    showToast({
      message: `Đã bỏ ${line.name}`,
      action: {
        label: 'Hoàn tác',
        onPress: () =>
          add({
            shop: { id: shop.id, name: shop.name, isOpen: shopOpen },
            dish: {
              id: line.dishId,
              name: line.name,
              price: line.unitPrice,
              imageUrl: line.imageUrl,
              isAvailable: !line.soldOut,
            },
            quantity: line.quantity,
            note: line.note,
            mode: 'set',
          }),
      },
    });
  }

  const header = (
    <ScreenHeader
      title="Xác nhận đơn"
      onBack={sending ? undefined : goBack}
      right={
        !sending ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xóa giỏ hàng"
            android_ripple={{ color: colors.dangerSoft, borderless: true, radius: 24 }}
            hitSlop={8}
            onPress={confirmClear}
            style={({ pressed }) => [s.clearIcon, pressed && s.pressed]}
          >
            <Icon name="trash" size={20} color={colors.danger} />
          </Pressable>
        ) : undefined
      }
    />
  );

  if (checkout.unresolved) {
    return (
      <Screen edges={['top', 'bottom']}>
        {header}
        <View style={s.center}>
          <StateView
            state="empty"
            icon="offline"
            title="Chưa rõ đơn đã được tạo chưa"
            detail="Kết nối bị ngắt khi đang đặt. Bấm gửi lại để kiểm tra: nếu đơn đã có, bạn sẽ thấy đúng đơn đó, không bị đặt hai lần."
          />
          <Button
            label="Gửi lại"
            onPress={() => void checkout.sendAgain()}
            loading={sending === 'again'}
          />
          <AppText color={colors.muted} style={s.hint}>
            Giỏ hàng vẫn được giữ trên máy.
          </AppText>
        </View>
      </Screen>
    );
  }

  const blocked =
    syncFailed ||
    checking ||
    blocker === 'closed' ||
    blocker === 'sold-out' ||
    total === undefined ||
    !!sending;

  return (
    <Screen edges={['top']}>
      {header}
      <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.flex}>
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {attempt?.body.restaurantId === shop.id && resendable && (
            <NoticeCard
              icon="offline"
              title="Lần đặt trước chưa rõ kết quả"
              detail="Đơn có thể đã được tạo. Chạm vào đây để xem danh sách đơn trước khi đặt lại."
              onPress={() => router.dismissTo('/student/orders')}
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
          {soldOut.length > 0 && (
            <NoticeCard
              title="Có món vừa hết"
              detail={`Bỏ ${soldOut.length} món đã hết bên dưới để đặt các món còn lại.`}
            />
          )}
          {message && (
            <NoticeCard
              {...message}
              onPress={quote.isError && !sending ? () => void retry() : undefined}
            />
          )}
          {syncFailed && (
            <NoticeCard
              icon="offline"
              title="Chưa lấy được tổng tiền mới nhất"
              detail="Đơn chưa được gửi, giỏ vẫn được giữ. Chạm để thử lại."
              onPress={() => void retry()}
            />
          )}

          {/* Điểm nhận hàng */}
          <Card
            onPress={sending ? undefined : () => router.push('/pickup')}
            accessibilityLabel={`Điểm nhận: ${pickup.kind === 'ready' ? pickup.point.name : 'chưa chọn'}. Bấm để đổi`}
            style={s.pickup}
          >
            <View style={s.pinCircle}>
              <Icon name="pin" size={18} color={colors.brand} />
            </View>
            <View style={s.flex}>
              <AppText variant="caption" color={colors.muted}>
                Giao đến
              </AppText>
              <AppText
                variant="bodyStrong"
                color={pickup.kind === 'gone' ? colors.danger : colors.ink}
              >
                {pickup.kind === 'ready'
                  ? pickup.point.name
                  : pickup.kind === 'gone'
                    ? 'Điểm nhận cũ không còn · Chọn lại'
                    : 'Chọn điểm nhận món'}
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                {user.name} · {user.phone}
              </AppText>
            </View>
            <Icon name="chevronRight" size={18} color={colors.muted} />
          </Card>

          {/* Danh sách món gộp trong một card nhóm */}
          <SectionHeader
            title={shop.name}
            action={{ label: 'Thêm món', onPress: () => router.push(shopHref(shop.id)) }}
          />
          <Card style={s.groupCard}>
            {lines.map((line, index) => (
              <View key={line.dishId}>
                {index > 0 && <View style={s.hairline} />}
                <LineRow
                  line={line}
                  disabled={!!sending}
                  onEdit={() => router.push(editDishHref(shop.id, line.dishId))}
                  onChangeQty={(qty) => setQuantity(line.dishId, qty)}
                  onRemove={() => removeLine(line)}
                />
              </View>
            ))}
          </Card>

          <TextField
            label="Ghi chú cho đơn (không bắt buộc)"
            placeholder="Ví dụ: gọi trước khi tới"
            value={checkout.note}
            onChangeText={checkout.setNote}
            maxLength={MAX_NOTE}
            editable={!sending}
          />

          {/* Phương thức thanh toán gộp trong một card */}
          <SectionHeader title="Phương thức thanh toán" />
          <Card style={s.groupCard} accessibilityRole="radiogroup">
            <PaymentRow
              value="COD"
              title={paymentMethodLabels.COD}
              detail={
                total === undefined ? 'Trả tại điểm hẹn.' : `Trả ${formatVnd(total)} tại điểm hẹn.`
              }
              selected={paymentMethod}
              onSelect={checkout.setPaymentMethod}
              disabled={!!sending}
            />
            <View style={s.hairline} />
            <PaymentRow
              value="QR"
              title={paymentMethodLabels.QR}
              detail="Chỉ thanh toán sau khi quán nhận đơn."
              selected={paymentMethod}
              onSelect={checkout.setPaymentMethod}
              disabled={!!sending}
            />
          </Card>

          {/* Chi tiết thanh toán */}
          <Card style={s.summary}>
            <SummaryRow label={`Tạm tính (${count} món)`} value={formatVnd(subtotal)} />
            <SummaryRow
              label="Phí giao đến điểm hẹn"
              value={
                deliveryFee === undefined
                  ? '—'
                  : deliveryFee === 0
                    ? 'Miễn phí'
                    : formatVnd(deliveryFee)
              }
            />
            <View style={s.hairline} />
            <View style={s.row}>
              <AppText variant="section" style={s.shrink}>
                Tổng thanh toán
              </AppText>
              <AppText variant="title" color={colors.brand}>
                {total === undefined ? '—' : formatVnd(total)}
              </AppText>
            </View>
          </Card>
        </ScrollView>

        {/* Thanh đặt đơn ghim cố định ở đáy màn hình */}
        <View style={[s.bottomBar, { paddingBottom: Math.max(bottom, space.md) }]}>
          <View style={s.totalCol}>
            <AppText variant="caption" color={colors.muted}>
              Tổng cộng
            </AppText>
            <AppText variant="title" color={colors.brand} numberOfLines={1}>
              {total === undefined ? '—' : formatVnd(total)}
            </AppText>
          </View>
          {blocker === 'pickup' ? (
            <Button label="Chọn điểm nhận" onPress={() => router.push('/pickup')} style={s.flex} />
          ) : (
            <Button
              label="Đặt đơn"
              onPress={() => void checkout.place()}
              disabled={blocked}
              loading={!!sending || checking}
              style={s.flex}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function LineRow({
  line,
  disabled,
  onEdit,
  onChangeQty,
  onRemove,
}: {
  line: CartLine;
  disabled: boolean;
  onEdit: () => void;
  onChangeQty: (qty: number) => void;
  onRemove: () => void;
}) {
  return (
    <View style={s.lineRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sửa món ${line.name}`}
        disabled={disabled || line.soldOut}
        onPress={onEdit}
        style={({ pressed }) => [s.lineMain, pressed && s.pressed]}
      >
        <RemoteImage uri={line.imageUrl} style={s.media} dimmed={line.soldOut} />
        <View style={s.lineText}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {line.name}
          </AppText>
          <AppText
            variant="caption"
            color={line.soldOut ? colors.danger : colors.muted}
            numberOfLines={1}
          >
            {line.soldOut ? 'Món vừa hết' : line.note ? line.note : 'Thêm ghi chú…'}
          </AppText>
          <AppText variant="bodyStrong" color={line.soldOut ? colors.muted : colors.ink}>
            {formatVnd(line.unitPrice)}
          </AppText>
        </View>
      </Pressable>
      {line.soldOut ? (
        <Button label="Xóa" variant="danger" size="sm" onPress={onRemove} />
      ) : (
        <QuantityStepper
          compact
          value={line.quantity}
          min={1}
          max={MAX_QUANTITY}
          onChange={onChangeQty}
          onRemove={onRemove}
          disabled={disabled}
          label={line.name}
        />
      )}
    </View>
  );
}

function PaymentRow({
  value,
  title,
  detail,
  selected,
  onSelect,
  disabled,
}: {
  value: PaymentMethod;
  title: string;
  detail: string;
  selected: PaymentMethod;
  onSelect: (value: PaymentMethod) => void;
  disabled: boolean;
}) {
  const checked = selected === value;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled }}
      android_ripple={{ color: 'rgba(66,91,154,0.08)' }}
      disabled={disabled}
      onPress={() => onSelect(value)}
      style={({ pressed }) => [s.payRow, pressed && s.pressed]}
    >
      <View style={[s.radio, checked && s.radioOn]}>{checked && <View style={s.dot} />}</View>
      <View style={s.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" color={colors.muted}>
          {detail}
        </AppText>
      </View>
    </Pressable>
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

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  hint: { textAlign: 'center', marginTop: space.lg },
  content: {
    paddingHorizontal: space.screen,
    paddingTop: space.xs,
    paddingBottom: space.xl,
    gap: space.md,
  },
  clearIcon: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  pressed: { opacity: 0.7 },
  pickup: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  pinCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCard: { overflow: 'hidden' },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
  },
  lineMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  media: { width: 56, height: 56, borderRadius: radius.chip },
  lineText: { flex: 1, gap: 2 },
  payRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.brand },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
  summary: { padding: space.lg, gap: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadows.bar,
  },
  totalCol: { minWidth: 96 },
});

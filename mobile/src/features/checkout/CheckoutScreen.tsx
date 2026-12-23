import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { recheckNetwork, useIsOnline } from '../../shared/api/network';
import { formatVnd } from '../../shared/format';
import { paymentMethodLabels } from '../../shared/orderTerms';
import { colors, radius, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Icon } from '../../shared/ui/Icon';
import { NoticeCard } from '../../shared/ui/NoticeCard';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { SectionHeader } from '../../shared/ui/SectionHeader';
import { StateView } from '../../shared/ui/StateView';
import { TextField } from '../../shared/ui/TextField';
import type { PaymentMethod } from '../../stores/attempt';
import { MAX_NOTE, useCart, type Cart } from '../../stores/cart';
import type { User } from '../auth/model';
import { useCurrentUser } from '../auth/session';
import type { Order } from '../orders/model';
import { usePickup } from '../pickup/usePickupPoints';
import { rejectionMessage, type Quote } from './placement';
import { useCheckout } from './useCheckout';

/**
 * Nút "Đặt đơn" nằm đúng chỗ nút "Tiếp tục" của giỏ. Đợi một nhịp sau khi màn hiện ra rồi mới nhận
 * chạm, để lần chạm thừa từ giỏ không tạo đơn (#73).
 */
const TAP_GUARD_MS = 1000;

/** S06, S06Q · Thanh toán; S21 · Mất kết nối; S22 · Món vừa hết. */
export default function CheckoutScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const shop = useCart((state) => state.shop);
  const lines = useCart((state) => state.lines);
  const clear = useCart((state) => state.clear);
  const [placed, setPlaced] = useState(false);

  function openOrder(order: Order) {
    // Server đã xác nhận tạo đơn, lúc này mới xoá giỏ.
    setPlaced(true);
    clear();
    // Bỏ giỏ và thanh toán khỏi lịch sử: Back từ đơn vừa đặt về danh sách đơn.
    router.dismissTo('/student/orders');
    router.push({ pathname: '/orders/[id]', params: { id: order.id } });
  }

  if (user && shop && lines.length > 0)
    return <CheckoutForm key={shop.id} user={user} cart={{ shop, lines }} onPlaced={openOrder} />;
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title="Thanh toán"
        onBack={placed ? undefined : () => router.dismissTo('/student')}
      />
      <View style={s.center}>
        {placed ? (
          <StateView state="loading" label="Đang mở đơn hàng…" />
        ) : (
          <StateView
            state="empty"
            icon="cart"
            title="Giỏ hàng đang trống"
            detail="Chọn món trước khi thanh toán nhé."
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

type FormProps = {
  user: User;
  cart: Cart & { shop: NonNullable<Cart['shop']> };
  onPlaced: (order: Order) => void;
};

function CheckoutForm({ user, cart, onPlaced }: FormProps) {
  const router = useRouter();
  const online = useIsOnline();
  const pickup = usePickup();
  const pickupId = pickup.kind === 'ready' ? pickup.point.id : null;
  const checkout = useCheckout({ userId: user.id, cart, pickupId, onPlaced });
  const { quote, sending, rejection, soldOut, paymentMethod } = checkout;

  const [armed, setArmed] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => setArmed(true), TAP_GUARD_MS);
      return () => {
        clearTimeout(timer);
        setArmed(false);
      };
    }, []),
  );

  // Đang gửi thì không cho rời màn, để kết quả luôn có chỗ hiện.
  useEffect(() => {
    if (!sending) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [sending]);

  // Android báo sai chiều cao khi bàn phím đóng, để lại khoảng trống dưới nút; chỉ né khi đang mở.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const backToCart = () => (router.canGoBack() ? router.back() : router.replace('/cart'));
  const header = <ScreenHeader title="Thanh toán" onBack={sending ? undefined : backToCart} />;

  if (checkout.unresolved)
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

  if (soldOut.length > 0)
    return (
      <Screen edges={['top', 'bottom']}>
        {header}
        <ScrollView contentContainerStyle={s.content}>
          <NoticeCard
            title="Có món vừa hết"
            detail="Đơn chưa được tạo. Bỏ món dưới đây khỏi giỏ để đặt các món còn lại."
          />
          {soldOut.map((line) => (
            <Card key={line.dishId} style={s.soldOut}>
              <AppText variant="bodyStrong" style={s.flex}>
                {line.name}
              </AppText>
              <AppText variant="captionStrong" color={colors.danger}>
                Hết món
              </AppText>
            </Card>
          ))}
        </ScrollView>
        <View style={s.actions}>
          <Button label="Sửa giỏ hàng" onPress={backToCart} />
        </View>
      </Screen>
    );

  const message = rejection && rejectionMessage(rejection);
  const failed = !message && (quote.isError || quote.isPaused || !online);
  const total = quote.data?.total;
  const waiting = !!sending || quote.isFetching || pickup.kind === 'unknown';
  // Tổng đổi hoặc quán mở lại thì báo giá mới tải được là đặt tiếp được.
  const ready = !!pickupId && total !== undefined && !quote.isError && !failed;

  async function reload() {
    if (await recheckNetwork()) void quote.refetch();
  }

  return (
    <Screen edges={['top', 'bottom']}>
      {header}
      <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.flex}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {message && (
            <NoticeCard
              {...message}
              onPress={quote.isError && !sending ? () => void reload() : undefined}
            />
          )}
          {failed && (
            <NoticeCard
              icon="offline"
              title="Chưa lấy được tổng tiền mới nhất"
              detail="Đơn chưa được gửi, giỏ vẫn được giữ. Chạm để thử lại."
              onPress={() => void reload()}
            />
          )}
          <Card
            onPress={sending ? undefined : () => router.push('/pickup')}
            accessibilityLabel={`Điểm nhận: ${pickup.kind === 'ready' ? pickup.point.name : 'chưa chọn'}. Bấm để đổi`}
            style={s.pickup}
          >
            <Icon name="pin" />
            <View style={s.flex}>
              <AppText variant="caption" color={colors.muted}>
                Điểm nhận hàng
              </AppText>
              <AppText variant="bodyStrong">
                {pickup.kind === 'ready' ? pickup.point.name : 'Chọn điểm nhận'}
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                {user.name} · {user.phone}
              </AppText>
            </View>
            <Icon name="chevronRight" size={20} />
          </Card>

          <SectionHeader title={cart.shop.name} />
          <Card style={s.card}>
            {(quote.data?.items ?? cart.lines).map((line) => (
              <View key={line.dishId} style={s.row}>
                <View style={s.flex}>
                  <AppText>
                    {line.quantity} × {line.name}
                  </AppText>
                  {!!line.note && (
                    <AppText variant="caption" color={colors.muted}>
                      {line.note}
                    </AppText>
                  )}
                </View>
                <AppText>{formatVnd(line.quantity * line.unitPrice)}</AppText>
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

          <SectionHeader title="Phương thức thanh toán" />
          <View accessibilityRole="radiogroup" style={s.group}>
            <PaymentOption
              value="COD"
              title={paymentMethodLabels.COD}
              detail={
                total === undefined ? 'Trả tại điểm hẹn.' : `Trả ${formatVnd(total)} tại điểm hẹn.`
              }
              selected={paymentMethod}
              onSelect={checkout.setPaymentMethod}
              disabled={!!sending}
            />
            <PaymentOption
              value="QR"
              title={paymentMethodLabels.QR}
              detail="Chỉ thanh toán sau khi quán nhận đơn."
              selected={paymentMethod}
              onSelect={checkout.setPaymentMethod}
              disabled={!!sending}
            />
          </View>
          <Summary quote={quote.data} />
          <AppText variant="caption" color={colors.muted}>
            Đơn chỉ được tạo khi bạn bấm “Đặt đơn”.
          </AppText>
        </ScrollView>
        <View style={s.actions}>
          {pickupId || pickup.kind === 'unknown' ? (
            <Button
              label={total === undefined ? 'Đặt đơn' : `Đặt đơn · ${formatVnd(total)}`}
              onPress={() => void checkout.place()}
              disabled={!ready}
              loading={(waiting || !armed) && !failed}
            />
          ) : (
            <Button label="Chọn điểm nhận" onPress={() => router.push('/pickup')} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

type OptionProps = {
  value: PaymentMethod;
  title: string;
  detail: string;
  selected: PaymentMethod;
  onSelect: (value: PaymentMethod) => void;
  disabled: boolean;
};

/** CB/Card/Payment: viền xanh và dấu tích khi chọn. */
function PaymentOption({ value, title, detail, selected, onSelect, disabled }: OptionProps) {
  const checked = selected === value;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onSelect(value)}
      style={[s.option, checked && s.optionOn]}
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

function Summary({ quote }: { quote?: Quote }) {
  const count = quote?.items.reduce((sum, line) => sum + line.quantity, 0);
  const fee = quote && (quote.deliveryFee === 0 ? 'Miễn phí' : formatVnd(quote.deliveryFee));
  return (
    <Card style={s.card}>
      <View style={s.row}>
        <AppText color={colors.muted} style={s.shrink}>
          Tạm tính{count ? ` (${count} món)` : ''}
        </AppText>
        <AppText>{quote ? formatVnd(quote.subtotal) : '—'}</AppText>
      </View>
      <View style={s.row}>
        <AppText color={colors.muted} style={s.shrink}>
          Phí giao đến điểm hẹn
        </AppText>
        <AppText>{fee ?? '—'}</AppText>
      </View>
      <View style={s.divider} />
      <View style={s.row}>
        <AppText variant="section" style={s.shrink}>
          Tổng thanh toán
        </AppText>
        <AppText variant="title" color={colors.brand}>
          {quote ? formatVnd(quote.total) : '—'}
        </AppText>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  // Cỡ chữ lớn: nhãn xuống dòng để số tiền luôn nằm trong thẻ.
  shrink: { flexShrink: 1 },
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  hint: { textAlign: 'center', marginTop: space.lg },
  content: {
    paddingHorizontal: space.screen,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.md,
  },
  pickup: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  card: { padding: space.lg, gap: space.md },
  soldOut: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  divider: { height: 1, backgroundColor: colors.border },
  group: { gap: space.md },
  option: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  optionOn: { borderColor: colors.brand },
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
  actions: { paddingHorizontal: space.screen, paddingTop: space.md, paddingBottom: space.sm },
});

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { z } from 'zod';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { formatVnd } from '../../../shared/format';
import { colors, fonts, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { QuantityStepper } from '../../../shared/ui/QuantityStepper';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import { MAX_NOTE, MAX_QUANTITY, useCart, type CartLine } from '../../../stores/cart';
import { canOrder, type Dish, type Restaurant } from '../model';
import { useAddToCart } from '../useAddToCart';
import { useMenu, useRestaurant } from '../useRestaurants';
import { shopHref } from '../routes';

const uuid = z.uuid();

/** S04 · Chi tiết món: ghi chú, số lượng và thêm vào giỏ. */
export default function DishScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; dishId: string; from?: string }>();
  const valid = uuid.safeParse(params.id).success && uuid.safeParse(params.dishId).success;
  const shopId = valid ? params.id : undefined;
  const shopQuery = useRestaurant(shopId);
  const menuQuery = useMenu(shopId);
  const shop = screenState(shopQuery);
  const dishes = screenState(menuQuery);
  // Không có API lấy một món, nên tìm trong thực đơn của đúng quán trên đường dẫn.
  const dish =
    dishes.kind === 'ready'
      ? dishes.data.find((item) => item.id === params.dishId && !item.isHidden)
      : undefined;
  const line = useCart((state) =>
    state.shop?.id === shopId ? state.lines.find((l) => l.dishId === params.dishId) : undefined,
  );
  const remove = useCart((state) => state.remove);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(shopId ? shopHref(shopId) : '/student');
    // Mở từ "Sửa món" trong giỏ thì sửa xong quay lại giỏ.
    if (params.from === 'cart') router.push('/cart');
  };

  const failure =
    shop.kind === 'failure' ? shop.failure : dishes.kind === 'failure' ? dishes.failure : undefined;
  let body: ReactNode;
  if (!valid || (dishes.kind === 'ready' && !dish)) {
    // Giỏ báo "Mở món để bỏ khỏi giỏ" cho cả món bị ẩn hay xoá, nên phải bỏ được món ngay tại đây.
    body = (
      <StateView
        state="empty"
        icon="menu"
        title="Món không còn trong thực đơn"
        detail={
          line
            ? 'Quán có thể vừa ẩn hoặc xoá món này. Bỏ món khỏi giỏ để tiếp tục đặt các món còn lại.'
            : 'Quán có thể vừa ẩn hoặc xoá món này.'
        }
        action={
          line
            ? {
                label: 'Bỏ món khỏi giỏ',
                onPress: () => {
                  remove(line.dishId);
                  goBack();
                },
              }
            : { label: 'Xem thực đơn', onPress: goBack }
        }
      />
    );
  } else if (failure) {
    body = (
      <StateView
        state="failure"
        failure={failure}
        onRetry={async () => {
          if (!(await recheckNetwork())) return;
          void shopQuery.refetch();
          void menuQuery.refetch();
        }}
        retrying={shopQuery.isFetching || menuQuery.isFetching}
      />
    );
  } else if (shop.kind === 'loading' || !dish) {
    body = <StateView state="loading" label="Đang tải món…" />;
  }

  if (body || shop.kind !== 'ready' || !dish) {
    return (
      <Screen>
        <ScreenHeader title="Chi tiết món" onBack={goBack} />
        <View style={s.center}>{body}</View>
      </Screen>
    );
  }

  // key: đổi món hoặc giỏ vừa được ghi thì tạo lại form từ dữ liệu mới, không giữ số lượng của món trước.
  return <DishForm key={dish.id} shop={shop.data} dish={dish} line={line} onDone={goBack} />;
}

type FormProps = { shop: Restaurant; dish: Dish; line?: CartLine; onDone: () => void };

function DishForm({ shop, dish, line, onDone }: FormProps) {
  const addToCart = useAddToCart();
  const remove = useCart((state) => state.remove);
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [note, setNote] = useState(line?.note ?? '');
  const [saving, setSaving] = useState(false);
  const orderable = canOrder(shop, dish);
  const total = formatVnd(dish.price * quantity);

  async function submit() {
    setSaving(true);
    try {
      const added = await addToCart({
        shop: { id: shop.id, name: shop.name, isOpen: shop.isOpen },
        dish,
        quantity,
        note,
        mode: 'set',
      });
      if (added) onDone();
    } finally {
      setSaving(false);
    }
  }

  const label = !shop.isOpen
    ? 'Quán đang tạm đóng'
    : !dish.isAvailable
      ? 'Món đã hết'
      : line
        ? 'Cập nhật giỏ'
        : 'Thêm vào giỏ';

  return (
    <Screen>
      <ScreenHeader title="Chi tiết món" onBack={onDone} />
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <RemoteImage uri={dish.imageUrl} style={s.hero} dimmed={!dish.isAvailable} />
          <View style={s.title}>
            <AppText variant="heading" accessibilityRole="header">
              {dish.name}
            </AppText>
            {!!dish.description && <AppText color={colors.muted}>{dish.description}</AppText>}
            <AppText variant="caption" color={colors.muted}>
              {shop.name}
            </AppText>
          </View>
          <AppText variant="section">{formatVnd(dish.price)} / phần</AppText>
          {!dish.isAvailable && (
            <AppText variant="bodyStrong" color={colors.danger}>
              Món này đang tạm hết. Bạn chọn món khác của quán nhé.
            </AppText>
          )}
          <View style={s.field}>
            <AppText variant="bodyStrong" nativeID="note-label">
              Ghi chú cho quán
            </AppText>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Không hành, thêm cay"
              placeholderTextColor={colors.muted}
              maxLength={MAX_NOTE}
              multiline
              editable={orderable}
              accessibilityLabelledBy="note-label"
              accessibilityLabel="Ghi chú cho quán"
              style={[s.note, !orderable && s.noteOff]}
            />
            <AppText variant="caption" color={colors.muted} style={s.counter}>
              {note.length}/{MAX_NOTE}
            </AppText>
          </View>
        </ScrollView>
        <View style={s.actions}>
          {line && !orderable && (
            <Button
              label="Bỏ món khỏi giỏ"
              variant="danger"
              onPress={() => {
                remove(dish.id);
                onDone();
              }}
            />
          )}
          {/* Số lượng và tổng tiền nằm ngay trên nút thêm để luôn thấy, không phải cuộn tìm. */}
          {orderable && (
            <View style={s.buy}>
              <QuantityStepper
                value={quantity}
                min={1}
                max={MAX_QUANTITY}
                onChange={setQuantity}
                label={dish.name}
              />
              <View style={s.total} accessible accessibilityLabel={`Tạm tính ${total}`}>
                <AppText variant="caption" color={colors.muted}>
                  Tạm tính
                </AppText>
                <AppText variant="section">{total}</AppText>
              </View>
            </View>
          )}
          <Button label={label} onPress={submit} disabled={!orderable} loading={saving} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.lg },
  // Ảnh tràn hết bề ngang như CB/Card/Hero dish.
  hero: { height: 220, marginHorizontal: -space.screen, marginBottom: space.xs },
  title: { gap: space.sm },
  field: { gap: space.sm },
  note: {
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  noteOff: { backgroundColor: colors.canvas, color: colors.muted },
  counter: { alignSelf: 'flex-end' },
  buy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  total: { alignItems: 'flex-end' },
  actions: {
    gap: space.sm,
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
});

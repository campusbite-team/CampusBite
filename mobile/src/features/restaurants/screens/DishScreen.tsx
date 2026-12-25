import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { recheckNetwork } from '../../../shared/api/network';
import { screenState } from '../../../shared/api/queryState';
import { formatVnd } from '../../../shared/format';
import { colors, fonts, radius, shadows, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Icon } from '../../../shared/ui/Icon';
import { QuantityStepper } from '../../../shared/ui/QuantityStepper';
import { RemoteImage } from '../../../shared/ui/RemoteImage';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import { MAX_NOTE, MAX_QUANTITY, useCart, type CartLine } from '../../../stores/cart';
import { canOrder, type Dish, type Restaurant } from '../model';
import { shopHref } from '../routes';
import { useAddToCart } from '../useAddToCart';
import { useMenu, useRestaurant } from '../useRestaurants';

const uuid = z.uuid();

/** S04 · Chi tiết món: ảnh tràn đỉnh, nút đóng nổi, thanh mua 1 hàng ghim đáy. */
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
    else if (params.from === 'cart') router.replace('/cart');
    else router.replace(shopId ? shopHref(shopId) : '/student');
  };

  const failure =
    shop.kind === 'failure' ? shop.failure : dishes.kind === 'failure' ? dishes.failure : undefined;
  let body: ReactNode;
  if (!valid || (dishes.kind === 'ready' && !dish)) {
    body = (
      <StateView
        state="empty"
        icon="menu"
        title="Món không còn trong thực đơn"
        detail={
          line
            ? 'Quán có thể vừa ẩn hoặc xóa món này. Bỏ món khỏi giỏ để tiếp tục đặt các món còn lại.'
            : 'Quán có thể vừa ẩn hoặc xóa món này.'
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
      <Screen edges={['top', 'bottom']}>
        <ScreenHeader title="Chi tiết món" onBack={goBack} backIcon="x" />
        <View style={s.center}>{body}</View>
      </Screen>
    );
  }

  // key: đổi món hoặc giỏ vừa được ghi thì tạo lại form từ dữ liệu mới, không giữ số lượng của món trước.
  return <DishForm key={dish.id} shop={shop.data} dish={dish} line={line} onDone={goBack} />;
}

type FormProps = { shop: Restaurant; dish: Dish; line?: CartLine; onDone: () => void };

function DishForm({ shop, dish, line, onDone }: FormProps) {
  const { top, bottom } = useSafeAreaInsets();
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
        ? `Cập nhật · ${total}`
        : `Thêm · ${total}`;

  return (
    <Screen edges={[]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đóng"
        hitSlop={8}
        onPress={onDone}
        style={({ pressed }) => [s.floatingClose, { top: top + space.sm }, pressed && s.pressed]}
      >
        <View style={s.circleBtn}>
          <Icon name="x" size={20} color={colors.brand} />
        </View>
      </Pressable>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <RemoteImage
            uri={dish.imageUrl}
            style={[s.hero, { height: 220 + top }]}
            dimmed={!dish.isAvailable}
          />
          <View style={s.sheetCap}>
            <View style={s.title}>
              <AppText variant="heading" accessibilityRole="header">
                {dish.name}
              </AppText>
              {!!dish.description && <AppText color={colors.muted}>{dish.description}</AppText>}
              <AppText variant="caption" color={colors.muted}>
                {shop.name}
              </AppText>
            </View>
            <AppText variant="title" color={colors.brand}>
              {formatVnd(dish.price)}
            </AppText>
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
          </View>
        </ScrollView>
        <View style={[s.actions, { paddingBottom: Math.max(bottom, space.md) }]}>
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
          <View style={s.actionRow}>
            {orderable && (
              <QuantityStepper
                value={quantity}
                min={1}
                max={MAX_QUANTITY}
                onChange={setQuantity}
                label={dish.name}
              />
            )}
            <Button
              label={label}
              onPress={submit}
              disabled={!orderable}
              loading={saving}
              style={s.flex}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  content: { paddingBottom: space.xl },
  hero: { width: '100%' },
  sheetCap: {
    marginTop: -20,
    paddingHorizontal: space.screen,
    paddingTop: space.lg,
    borderTopLeftRadius: radius.card + 4,
    borderTopRightRadius: radius.card + 4,
    backgroundColor: colors.canvas,
    gap: space.md,
  },
  title: { gap: space.xs },
  field: { gap: space.sm, marginTop: space.xs },
  note: {
    minHeight: 80,
    borderRadius: radius.control,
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
  actions: {
    gap: space.sm,
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadows.bar,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  floatingClose: {
    position: 'absolute',
    left: space.screen,
    width: touchTarget,
    height: touchTarget,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  pressed: { opacity: 0.8 },
});

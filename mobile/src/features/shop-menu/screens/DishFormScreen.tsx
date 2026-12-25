import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type TextInput } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { formatVnd } from '../../../shared/format';
import { colors, space } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { FormError, FormScroll } from '../../../shared/ui/form';
import { Screen } from '../../../shared/ui/Screen';
import { ScreenHeader } from '../../../shared/ui/ScreenHeader';
import { StateView } from '../../../shared/ui/StateView';
import { TextField } from '../../../shared/ui/TextField';
import { dishFormMutation, type ShopMenuKey } from '../api/shopMenu';
import {
  checkDish,
  DISH_NAME_MAX,
  DISH_NOTE_MAX,
  parsePrice,
  type DishErrors,
  type DishForm,
  type MenuDish,
} from '../model';
import { useShopMenu, useShopMenuKey } from '../useShopMenu';

/** H13 · Thêm món mới và H09 · Chỉnh sửa món (mở toàn màn, ẩn tab bar). */
export default function DishFormScreen({ dishId }: { dishId?: string }) {
  const router = useRouter();
  const queryKey = useShopMenuKey();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/shop/menu'));
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title={dishId ? 'Sửa món' : 'Thêm món'} backIcon="x" onBack={back} />
      {!queryKey ? (
        <View style={s.center}>
          <StateView state="failure" failure={{ kind: 'auth' }} />
        </View>
      ) : dishId ? (
        <EditDish queryKey={queryKey} dishId={dishId} onDone={back} />
      ) : (
        <DishFields queryKey={queryKey} onDone={back} />
      )}
    </Screen>
  );
}

type Props = { queryKey: ShopMenuKey; onDone: () => void };

function EditDish({ dishId, ...props }: Props & { dishId: string }) {
  const query = useShopMenu(props.queryKey);
  const dish = query.data?.find((item) => item.id === dishId);
  if (dish) return <DishFields dish={dish} {...props} />;
  return (
    <View style={s.center}>
      {query.isPending && query.fetchStatus !== 'paused' ? (
        <StateView state="loading" label="Đang tải món" />
      ) : query.data ? (
        <StateView state="empty" icon="menu" title="Không tìm thấy món này" />
      ) : (
        <StateView
          state="failure"
          failure={query.error ? classifyError(query.error) : { kind: 'offline' }}
          onRetry={() => void query.refetch()}
        />
      )}
    </View>
  );
}

function DishFields({ queryKey, dish, onDone }: Props & { dish?: MenuDish }) {
  const client = useQueryClient();
  const [form, setForm] = useState<DishForm>({
    name: dish?.name ?? '',
    price: dish ? String(dish.price) : '',
    description: dish?.description ?? '',
  });
  const [errors, setErrors] = useState<DishErrors>({});
  const priceRef = useRef<TextInput>(null);
  const noteRef = useRef<TextInput>(null);
  // `isPending` chỉ đổi ở lần vẽ sau, nên chạm đúp cần khóa riêng.
  const sending = useRef(false);
  const mutation = useMutation(dishFormMutation(client, queryKey));
  const pending = mutation.isPending;
  const price = parsePrice(form.price);

  const change = (field: keyof DishForm) => (text: string) => {
    setForm((prev) => ({ ...prev, [field]: text }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  function send(input: Parameters<typeof mutation.mutate>[0]['input']) {
    if (sending.current) return;
    sending.current = true;
    Keyboard.dismiss();
    mutation.mutate(
      { dishId: dish?.id, input },
      {
        onSuccess: onDone,
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  }

  function submit() {
    const checked = checkDish(form);
    setErrors(checked.errors);
    if (checked.input) send(checked.input);
  }

  return (
    <FormScroll>
      <View style={s.form}>
        <TextField
          label="Tên món"
          value={form.name}
          onChangeText={change('name')}
          error={errors.name}
          maxLength={DISH_NAME_MAX}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => priceRef.current?.focus()}
          editable={!pending}
        />
        <View style={s.price}>
          <TextField
            ref={priceRef}
            label="Giá một phần"
            value={form.price}
            onChangeText={change('price')}
            error={errors.price}
            placeholder="Ví dụ: 35000"
            keyboardType="number-pad"
            maxLength={12}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => noteRef.current?.focus()}
            editable={!pending}
          />
          {price !== undefined && !errors.price && (
            <AppText variant="caption" color={colors.muted}>
              Sinh viên thấy {formatVnd(price)}
            </AppText>
          )}
        </View>
        <TextField
          ref={noteRef}
          label="Mô tả (không bắt buộc)"
          value={form.description}
          onChangeText={change('description')}
          placeholder="Ví dụ: Cơm tấm sườn nướng, mỡ hành"
          maxLength={DISH_NOTE_MAX}
          editable={!pending}
        />
        {mutation.error && (
          <FormError message={failureMessage(classifyError(mutation.error).kind, !dish)} />
        )}
        <Button label={dish ? 'Lưu thay đổi' : 'Thêm món'} onPress={submit} loading={pending} />
        {dish && (
          <Button
            variant="secondary"
            label={dish.isHidden ? 'Hiện món với sinh viên' : 'Ẩn món khỏi thực đơn'}
            onPress={() => send({ isHidden: !dish.isHidden })}
            disabled={pending}
          />
        )}
      </View>
    </FormScroll>
  );
}

function failureMessage(kind: ReturnType<typeof classifyError>['kind'], adding: boolean) {
  if (kind === 'offline') return 'Mất kết nối khi lưu. Kiểm tra mạng rồi thử lại.';
  if (kind === 'auth') return 'Phiên đã hết hạn. Đăng nhập lại để lưu món.';
  if (kind === 'request') return 'Thông tin món chưa đúng. Kiểm tra lại các ô trên.';
  return adding
    ? 'Chưa rõ món đã được thêm chưa. Quay lại thực đơn xem trước khi thêm lại.'
    : 'Chưa lưu được món. Vui lòng thử lại.';
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: space.screen },
  form: { gap: space.lg },
  price: { gap: space.xs },
});

import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type TextInput } from 'react-native';
import { classifyError } from '../../shared/api/errors';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { FormError, FormScroll } from '../../shared/ui/form';
import { TextField } from '../../shared/ui/TextField';
import { PasswordField } from './form';
import {
  checkRegistration,
  EMAIL_MAX,
  NAME_MAX,
  PASSWORD_MIN,
  registerFailureMessage,
  SignInAfterRegisterError,
  type Registration,
  type RegistrationErrors,
  type RegistrationField,
  type User,
} from './model';
import { auth } from './session';

const empty: Registration = { name: '', phone: '', email: '', password: '' };
const emptyShop = { name: '', address: '' };

/** Mỗi vai có route riêng; dùng chung biểu mẫu và cách tạo phiên. */
export default function RegisterScreen({ role }: { role: User['role'] }) {
  const isShop = role === 'SHOP';
  const [input, setInput] = useState(empty);
  const [shop, setShop] = useState(emptyShop);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const addressRef = useRef<TextInput>(null);
  const nameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  // `isPending` chỉ đổi ở lần vẽ sau, nên chạm đúp cần khóa riêng.
  const sending = useRef(false);
  const register = useMutation({
    mutationFn: auth.register,
    onError: (error) => {
      if (error instanceof SignInAfterRegisterError)
        router.dismissTo({ pathname: '/login', params: { registered: error.email } });
    },
    onSettled: () => {
      sending.current = false;
    },
  });
  const pending = register.isPending;

  const clearError = (field: RegistrationField) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };
  const change = (field: Exclude<keyof Registration, 'shop'>) => (text: string) => {
    setInput((prev) => ({ ...prev, [field]: text }));
    clearError(field);
  };
  const changeShop = (field: keyof typeof emptyShop) => (text: string) => {
    setShop((prev) => ({ ...prev, [field]: text }));
    clearError(field === 'name' ? 'shopName' : 'shopAddress');
  };
  const submit = () => {
    if (sending.current) return;
    const body = isShop ? { ...input, shop } : input;
    const found = checkRegistration(body);
    setErrors(found);
    if (Object.keys(found).length) return;
    sending.current = true;
    // Lỗi trả về đẩy nút xuống dưới bàn phím nếu bàn phím còn mở.
    Keyboard.dismiss();
    register.mutate(body);
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace('/register'));

  const failure =
    register.error && !(register.error instanceof SignInAfterRegisterError)
      ? registerFailureMessage(classifyError(register.error))
      : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title={isShop ? 'Đăng ký quán ăn' : 'Đăng ký sinh viên'}
        onBack={pending ? undefined : back}
      />
      <FormScroll>
        <View style={s.form}>
          {isShop && (
            <>
              <TextField
                label="Tên quán"
                value={shop.name}
                onChangeText={changeShop('name')}
                error={errors.shopName}
                autoCapitalize="words"
                maxLength={NAME_MAX}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => addressRef.current?.focus()}
                editable={!pending}
              />
              <TextField
                ref={addressRef}
                label="Địa chỉ quán"
                value={shop.address}
                onChangeText={changeShop('address')}
                error={errors.shopAddress}
                placeholder="Ví dụ: Cổng B2, Ký túc xá khu B"
                maxLength={NAME_MAX}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => nameRef.current?.focus()}
                editable={!pending}
              />
            </>
          )}
          <TextField
            ref={nameRef}
            label={isShop ? 'Họ tên chủ quán' : 'Họ tên'}
            value={input.name}
            onChangeText={change('name')}
            error={errors.name}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            maxLength={NAME_MAX}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => phoneRef.current?.focus()}
            editable={!pending}
          />
          <TextField
            ref={phoneRef}
            label="Số điện thoại"
            value={input.phone}
            onChangeText={change('phone')}
            error={errors.phone}
            placeholder={isShop ? 'Sinh viên gọi số này khi cần' : 'Quán gọi số này khi giao tới'}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            maxLength={20}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
            editable={!pending}
          />
          <TextField
            ref={emailRef}
            label="Email"
            value={input.email}
            onChangeText={change('email')}
            error={errors.email}
            placeholder="ten@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            maxLength={EMAIL_MAX}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            editable={!pending}
          />
          <PasswordField
            ref={passwordRef}
            value={input.password}
            onChangeText={change('password')}
            error={errors.password}
            placeholder={`Ít nhất ${PASSWORD_MIN} ký tự`}
            autoComplete="new-password"
            textContentType="newPassword"
            onSubmitEditing={submit}
            editable={!pending}
          />
          {failure && <FormError message={failure} />}
          <Button label="Tạo tài khoản" onPress={submit} loading={pending} />
          {isShop && (
            <AppText variant="caption" color={colors.muted} style={s.note}>
              Quán mới bắt đầu ở trạng thái tạm đóng. Bạn thêm món rồi mở nhận đơn khi sẵn sàng.
            </AppText>
          )}
        </View>
      </FormScroll>
    </Screen>
  );
}

const s = StyleSheet.create({
  form: { gap: space.lg },
  note: { textAlign: 'center' },
});

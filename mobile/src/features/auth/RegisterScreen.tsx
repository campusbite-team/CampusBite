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
import { TextField } from '../../shared/ui/TextField';
import { FormError, FormScroll, PasswordField } from './form';
import {
  checkRegistration,
  EMAIL_MAX,
  NAME_MAX,
  PASSWORD_MIN,
  registerFailureMessage,
  SignInAfterRegisterError,
  type Registration,
  type RegistrationErrors,
} from './model';
import { auth } from './session';

const empty: Registration = { name: '', phone: '', email: '', password: '' };

/** Đăng ký tài khoản sinh viên. Đăng nhập xong thì app/_layout.tsx tự mở khu vực sinh viên. */
export default function RegisterScreen() {
  const [input, setInput] = useState(empty);
  const [errors, setErrors] = useState<RegistrationErrors>({});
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

  const change = (field: keyof Registration) => (text: string) => {
    setInput((prev) => ({ ...prev, [field]: text }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };
  const submit = () => {
    if (sending.current) return;
    const found = checkRegistration(input);
    setErrors(found);
    if (Object.keys(found).length) return;
    sending.current = true;
    // Lỗi trả về đẩy nút xuống dưới bàn phím nếu bàn phím còn mở.
    Keyboard.dismiss();
    register.mutate(input);
  };
  const back = () => router.dismissTo('/login');

  const failure =
    register.error && !(register.error instanceof SignInAfterRegisterError)
      ? registerFailureMessage(classifyError(register.error))
      : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Tạo tài khoản sinh viên" onBack={pending ? undefined : back} />
      <FormScroll>
        <View style={s.form}>
          <TextField
            label="Họ tên"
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
            placeholder="Quán gọi số này khi giao tới"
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
          <AppText variant="caption" color={colors.muted} style={s.note}>
            Tài khoản quán do nhóm CampusBite cấp riêng.
          </AppText>
        </View>
      </FormScroll>
    </Screen>
  );
}

const s = StyleSheet.create({
  form: { gap: space.lg },
  note: { textAlign: 'center' },
});

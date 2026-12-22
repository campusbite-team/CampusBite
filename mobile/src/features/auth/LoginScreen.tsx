import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';
import { classifyError } from '../../shared/api/errors';
import { colors, radius, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Icon } from '../../shared/ui/Icon';
import { NoticeCard } from '../../shared/ui/NoticeCard';
import { Screen } from '../../shared/ui/Screen';
import { TextField } from '../../shared/ui/TextField';
import { checkCredentials, loginFailureMessage, EMAIL_MAX, type CredentialErrors } from './model';
import { FormError, FormScroll, PasswordField } from './form';
import { auth, useSession } from './session';

/**
 * Đăng nhập chung cho sinh viên và quán. Không có nút chọn vai: server trả vai trò của tài khoản và
 * app mở đúng khu vực (app/_layout.tsx). Đổi vai bằng cách đăng xuất rồi đăng nhập tài khoản khác.
 */
export default function LoginScreen({ registered }: { registered?: string }) {
  const expired = useSession((state) => state.status === 'signedOut' && state.reason === 'expired');
  const [email, setEmail] = useState(registered ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<CredentialErrors>({});
  const passwordRef = useRef<TextInput>(null);
  const login = useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      auth.signIn(input.email, input.password),
  });

  const submit = () => {
    if (login.isPending) return;
    const found = checkCredentials(email, password);
    setErrors(found);
    if (found.email || found.password) return;
    login.mutate({ email, password });
  };

  const failure = login.isError ? loginFailureMessage(classifyError(login.error)) : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <FormScroll>
        <View style={s.brand}>
          <View style={s.mark}>
            <Icon name="menu" size={28} color={colors.onBrand} />
          </View>
          <AppText variant="heading" color={colors.brand}>
            CampusBite
          </AppText>
          <AppText color={colors.muted}>Đặt món trong Làng Đại học, nhận tại điểm hẹn.</AppText>
        </View>

        {registered && (
          <NoticeCard
            icon="user"
            title="Đã tạo tài khoản"
            detail="Chưa đăng nhập được ngay. Nhập mật khẩu vừa đặt để vào ứng dụng."
          />
        )}
        {expired && !registered && (
          <NoticeCard
            icon="lock"
            title="Phiên đăng nhập đã hết hạn"
            detail="Vui lòng đăng nhập lại để tiếp tục."
          />
        )}

        <View style={s.form}>
          <AppText variant="title">Đăng nhập</AppText>
          <TextField
            label="Email"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
            }}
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
            editable={!login.isPending}
          />
          <PasswordField
            ref={passwordRef}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
            }}
            error={errors.password}
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={submit}
            editable={!login.isPending}
          />
          {failure && <FormError message={failure} />}
          <Button label="Đăng nhập" onPress={submit} loading={login.isPending} />
          <Button
            label="Tạo tài khoản sinh viên"
            variant="secondary"
            onPress={() => router.navigate('/register')}
            disabled={login.isPending}
          />
        </View>

        <View style={s.spacer} />
        <AppText variant="caption" color={colors.muted} style={s.footnote}>
          Sinh viên và quán dùng chung ứng dụng. Sau khi đăng nhập, app mở đúng giao diện của tài
          khoản. Tài khoản quán do nhóm CampusBite cấp.
        </AppText>
      </FormScroll>
    </Screen>
  );
}

const s = StyleSheet.create({
  brand: { gap: space.sm, paddingTop: space.xxl },
  mark: {
    width: 56,
    height: 56,
    borderRadius: radius.card,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  form: { gap: space.lg },
  spacer: { flexGrow: 1 },
  footnote: { textAlign: 'center' },
});

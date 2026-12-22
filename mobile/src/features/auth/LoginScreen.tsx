import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextInput,
} from 'react-native';
import { classifyError } from '../../shared/api/errors';
import { colors, radius, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Icon } from '../../shared/ui/Icon';
import { NoticeCard } from '../../shared/ui/NoticeCard';
import { Screen } from '../../shared/ui/Screen';
import { TextField } from '../../shared/ui/TextField';
import {
  checkCredentials,
  loginFailureMessage,
  PASSWORD_MAX,
  EMAIL_MAX,
  type CredentialErrors,
} from './model';
import { auth, useSession } from './session';

/**
 * Đăng nhập chung cho sinh viên và quán. Không có nút chọn vai: server trả vai trò của tài khoản và
 * app mở đúng khu vực (app/_layout.tsx). Đổi vai bằng cách đăng xuất rồi đăng nhập tài khoản khác.
 */
export default function LoginScreen() {
  const expired = useSession((state) => state.status === 'signedOut' && state.reason === 'expired');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hidden, setHidden] = useState(true);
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
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.brand}>
            <View style={s.mark}>
              <Icon name="menu" size={28} color={colors.onBrand} />
            </View>
            <AppText variant="heading" color={colors.brand}>
              CampusBite
            </AppText>
            <AppText color={colors.muted}>Đặt món trong Làng Đại học, nhận tại điểm hẹn.</AppText>
          </View>

          {expired && (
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
            <TextField
              ref={passwordRef}
              label="Mật khẩu"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
              }}
              error={errors.password}
              secureTextEntry={hidden}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              maxLength={PASSWORD_MAX}
              returnKeyType="go"
              onSubmitEditing={submit}
              editable={!login.isPending}
              trailing={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={hidden ? 'Hiện mật khẩu' : 'Ẩn mật khẩu'}
                  onPress={() => setHidden((value) => !value)}
                  hitSlop={4}
                  style={s.reveal}
                >
                  <Icon name={hidden ? 'eye' : 'eyeOff'} size={20} color={colors.muted} />
                </Pressable>
              }
            />
            {failure && (
              <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.failure}>
                <Icon name="alert" size={18} color={colors.danger} />
                <AppText color={colors.danger} style={s.flex}>
                  {failure}
                </AppText>
              </View>
            )}
            <Button label="Đăng nhập" onPress={submit} loading={login.isPending} />
          </View>

          <View style={s.spacer} />
          <AppText variant="caption" color={colors.muted} style={s.footnote}>
            Sinh viên và quán dùng chung ứng dụng. Sau khi đăng nhập, app mở đúng giao diện của tài
            khoản. Tài khoản quán do nhóm CampusBite cấp.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: space.screen, gap: space.xl },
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
  reveal: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  failure: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    padding: space.md,
    borderRadius: radius.control,
    backgroundColor: colors.dangerSoft,
  },
  spacer: { flexGrow: 1 },
  footnote: { textAlign: 'center' },
});

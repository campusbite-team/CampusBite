import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { classifyError } from '../../shared/api/errors';
import { colors, radius, shadows, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Icon } from '../../shared/ui/Icon';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { FormError } from '../../shared/ui/form';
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

/** Quán ăn chia 2 bước (Thông tin quán → Tài khoản chủ quán); nút chính ghim cố định ở đáy. */
export default function RegisterScreen({ role }: { role: User['role'] }) {
  const isShop = role === 'SHOP';
  const { bottom } = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2>(1);
  const [input, setInput] = useState(empty);
  const [shop, setShop] = useState(emptyShop);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const addressRef = useRef<TextInput>(null);
  const nameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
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

  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  useEffect(() => {
    if (!isShop || step !== 2 || pending) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(1);
      return true;
    });
    return () => sub.remove();
  }, [isShop, step, pending]);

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

  function nextStep() {
    const found = checkRegistration({ ...input, shop });
    const shopErrors: RegistrationErrors = {
      ...(found.shopName ? { shopName: found.shopName } : {}),
      ...(found.shopAddress ? { shopAddress: found.shopAddress } : {}),
    };
    setErrors((prev) => ({
      ...prev,
      shopName: shopErrors.shopName,
      shopAddress: shopErrors.shopAddress,
    }));
    if (shopErrors.shopName || shopErrors.shopAddress) return;
    Keyboard.dismiss();
    setStep(2);
  }

  function submit() {
    if (sending.current) return;
    const body = isShop ? { ...input, shop } : input;
    const found = checkRegistration(body);
    setErrors(found);
    if (Object.keys(found).length) return;
    sending.current = true;
    Keyboard.dismiss();
    register.mutate(body);
  }

  const back = () => {
    if (isShop && step === 2) {
      setStep(1);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/register');
  };

  const failure =
    register.error && !(register.error instanceof SignInAfterRegisterError)
      ? registerFailureMessage(classifyError(register.error))
      : null;

  const showShopStep1 = isShop && step === 1;
  const showAccountFields = !isShop || step === 2;

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title={isShop ? 'Đăng ký quán ăn' : 'Đăng ký sinh viên'}
        subtitle={
          isShop
            ? step === 1
              ? 'Bước 1/2 · Thông tin quán'
              : 'Bước 2/2 · Tài khoản chủ quán'
            : undefined
        }
        onBack={pending ? undefined : back}
      />
      {isShop && (
        <View style={s.progressRow}>
          <View style={[s.progressSegment, s.progressActive]} />
          <View style={[s.progressSegment, step === 2 && s.progressActive]} />
        </View>
      )}
      <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.flex}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {showShopStep1 && (
            <View style={s.form}>
              <TextField
                label="Tên quán"
                value={shop.name}
                onChangeText={changeShop('name')}
                error={errors.shopName}
                placeholder="Ví dụ: Cơm tấm Cô Ba"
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
                returnKeyType="done"
                onSubmitEditing={nextStep}
                editable={!pending}
              />
              <AppText variant="caption" color={colors.muted}>
                Sinh viên sẽ thấy tên và địa chỉ này khi tìm quán trong khu vực.
              </AppText>
            </View>
          )}

          {showAccountFields && (
            <View style={s.form}>
              {isShop && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sửa thông tin quán"
                  disabled={pending}
                  onPress={() => setStep(1)}
                  style={({ pressed }) => [s.shopChip, pressed && s.pressed]}
                >
                  <Icon name="store" size={18} color={colors.brand} />
                  <View style={s.flex}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {shop.name.trim()}
                    </AppText>
                    <AppText variant="caption" color={colors.muted} numberOfLines={1}>
                      {shop.address.trim()}
                    </AppText>
                  </View>
                  <AppText variant="captionStrong" color={colors.brand}>
                    Sửa
                  </AppText>
                </Pressable>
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
                placeholder={
                  isShop ? 'Sinh viên gọi số này khi cần' : 'Quán gọi số này khi giao tới'
                }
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
              {isShop && (
                <AppText variant="caption" color={colors.muted} style={s.note}>
                  Quán mới bắt đầu ở trạng thái tạm đóng. Bạn thêm món rồi mở nhận đơn khi sẵn sàng.
                </AppText>
              )}
            </View>
          )}
        </ScrollView>

        <View style={[s.bottomBar, { paddingBottom: Math.max(bottom, space.md) }]}>
          {showShopStep1 ? (
            <Button label="Tiếp tục" onPress={nextStep} />
          ) : (
            <Button label="Tạo tài khoản" onPress={submit} loading={pending} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  progressRow: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.screen,
    paddingBottom: space.sm,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  progressActive: {
    backgroundColor: colors.brand,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: space.screen,
    paddingTop: space.sm,
    paddingBottom: space.xl,
  },
  form: { gap: space.lg },
  shopChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.control,
    backgroundColor: colors.cream,
  },
  pressed: { opacity: 0.75 },
  note: { textAlign: 'center' },
  bottomBar: {
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadows.bar,
  },
});

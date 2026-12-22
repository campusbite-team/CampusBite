import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextInput,
  type TextInputProps,
} from 'react-native';
import { colors, radius, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Icon } from '../../shared/ui/Icon';
import { TextField } from '../../shared/ui/TextField';
import { PASSWORD_MAX } from './model';

/** Vùng cuộn của biểu mẫu, tự co lại khi bàn phím mở để không che ô nhập và nút gửi. */
export function FormScroll({ children }: { children: ReactNode }) {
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
  return (
    <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.flex}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type Props = Omit<TextInputProps, 'style'> & { error?: string };

/** Ô mật khẩu có nút hiện/ẩn, dùng ở màn đăng nhập và đăng ký. */
export const PasswordField = forwardRef<TextInput, Props>(function PasswordField(props, ref) {
  const [hidden, setHidden] = useState(true);
  return (
    <TextField
      ref={ref}
      label="Mật khẩu"
      secureTextEntry={hidden}
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={PASSWORD_MAX}
      returnKeyType="go"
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
      {...props}
    />
  );
});

export function FormError({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.failure}>
      <Icon name="alert" size={18} color={colors.danger} />
      <AppText color={colors.danger} style={s.flex}>
        {message}
      </AppText>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: space.screen, gap: space.xl },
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
});

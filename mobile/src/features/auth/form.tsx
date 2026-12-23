import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, type TextInput, type TextInputProps } from 'react-native';
import { colors, touchTarget } from '../../shared/theme';
import { Icon } from '../../shared/ui/Icon';
import { TextField } from '../../shared/ui/TextField';
import { PASSWORD_MAX } from './model';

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

const s = StyleSheet.create({
  reveal: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

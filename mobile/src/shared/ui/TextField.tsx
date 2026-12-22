import { forwardRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, radius, space, touchTarget } from '../theme';
import { AppText } from './AppText';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  /** Nút nhỏ bên phải ô, ví dụ ẩn/hiện mật khẩu. */
  trailing?: ReactNode;
};

/** CB/Input/Field: nhãn phía trên, ô trắng viền nhạt, lỗi hiện ngay dưới ô. */
export const TextField = forwardRef<TextInput, Props>(function TextField(
  { label, error, trailing, editable = true, onFocus, onBlur, ...input },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const border = error ? colors.danger : focused ? colors.brand : colors.border;
  return (
    <View style={s.field}>
      <AppText variant="bodyStrong">{label}</AppText>
      <View style={[s.box, { borderColor: border }, !editable && s.boxOff, focused && s.boxFocus]}>
        <TextInput
          ref={ref}
          {...input}
          editable={editable}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.muted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[s.input, !editable && s.inputOff]}
        />
        {trailing}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.danger} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  field: { gap: space.sm },
  box: {
    minHeight: Math.max(52, touchTarget),
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.control,
    borderWidth: 1,
    backgroundColor: colors.card,
    paddingLeft: space.lg,
  },
  boxFocus: { borderWidth: 1.5 },
  boxOff: { backgroundColor: colors.canvas },
  input: {
    flex: 1,
    minHeight: Math.max(52, touchTarget),
    paddingRight: space.lg,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
  },
  inputOff: { color: colors.muted },
});

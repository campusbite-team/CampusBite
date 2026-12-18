import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radius, touchTarget } from '../theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const tone: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.brand, fg: colors.onBrand, border: colors.brand },
  secondary: { bg: colors.card, fg: colors.brand, border: colors.border },
  danger: { bg: colors.card, fg: colors.danger, border: colors.danger },
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, style }: Props) {
  const inactive = disabled || loading;
  const t = inactive
    ? { bg: colors.border, fg: colors.disabled, border: colors.border }
    : tone[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        s.base,
        { backgroundColor: t.bg, borderColor: t.border },
        pressed && s.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={t.fg} />
      ) : (
        <AppText variant="button" color={t.fg}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: {
    minHeight: Math.max(52, touchTarget),
    borderRadius: radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pressed: { opacity: 0.85 },
});

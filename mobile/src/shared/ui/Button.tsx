import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radius, space, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'md' | 'sm';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const tone: Record<Variant, { bg: string; fg: string; border: string; ripple: string }> = {
  primary: {
    bg: colors.brand,
    fg: colors.onBrand,
    border: colors.brand,
    ripple: 'rgba(255,255,255,0.2)',
  },
  secondary: {
    bg: colors.card,
    fg: colors.brand,
    border: colors.border,
    ripple: 'rgba(66,91,154,0.1)',
  },
  danger: {
    bg: colors.card,
    fg: colors.danger,
    border: colors.danger,
    ripple: 'rgba(180,35,24,0.1)',
  },
  ghost: {
    bg: 'transparent',
    fg: colors.brand,
    border: 'transparent',
    ripple: 'rgba(66,91,154,0.1)',
  },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  style,
}: Props) {
  const inactive = disabled || loading;
  const t = inactive
    ? variant === 'ghost'
      ? { bg: 'transparent', fg: colors.disabled, border: 'transparent', ripple: 'transparent' }
      : { bg: colors.border, fg: colors.disabled, border: colors.border, ripple: 'transparent' }
    : tone[variant];
  const small = size === 'sm';
  return (
    <View style={[s.base, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, ...(loading ? { busy: true } : {}) }}
        disabled={inactive}
        hitSlop={small ? 4 : undefined}
        android_ripple={{ color: tone[variant].ripple }}
        onPress={onPress}
        style={({ pressed }) => [s.press, small ? s.sm : s.md, pressed && s.pressed]}
      >
        {loading ? (
          <ActivityIndicator color={t.fg} size={small ? 'small' : undefined} />
        ) : (
          <View style={s.content}>
            {icon && <Icon name={icon} size={small ? 16 : 18} color={t.fg} />}
            <AppText variant={small ? 'bodyStrong' : 'button'} color={t.fg} numberOfLines={1}>
              {label}
            </AppText>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  base: {
    borderRadius: radius.control,
    borderWidth: 1,
    overflow: 'hidden',
  },
  press: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  md: {
    minHeight: Math.max(48, touchTarget),
    paddingHorizontal: space.lg,
  },
  sm: {
    minHeight: 40,
    paddingHorizontal: space.md,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pressed: { opacity: 0.85 },
});

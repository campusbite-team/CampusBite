import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { colors, radius, shadows } from '../theme';

type Props = ViewProps & {
  tone?: 'plain' | 'cream';
  rounded?: 'card' | 'control';
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Thẻ trắng nổi nhẹ hoặc thẻ nền kem không viền, như CB/Card và CB/Card/Notice. */
export function Card({ tone = 'plain', rounded = 'card', onPress, style, ...rest }: Props) {
  const look = [s.base, { borderRadius: radius[rounded] }, tone === 'cream' ? s.cream : s.plain];
  if (!onPress) return <View {...rest} style={[look, style]} />;
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      android_ripple={{ color: 'rgba(66,91,154,0.08)' }}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && s.pressed, style]}
    />
  );
}

const s = StyleSheet.create({
  base: { overflow: 'hidden' },
  plain: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadows.card,
  },
  cream: { backgroundColor: colors.cream },
  pressed: { opacity: 0.88 },
});

import { Pressable, StyleSheet } from 'react-native';
import { colors, radius, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  pill?: boolean;
};

export function OrderChoice({ label, selected, onPress, disabled, pill = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      android_ripple={{ color: 'rgba(66,91,154,0.1)' }}
      disabled={disabled}
      hitSlop={pill ? 6 : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        s.choice,
        pill && s.pill,
        selected && s.selected,
        pressed && s.pressed,
      ]}
    >
      <AppText
        variant={pill ? 'captionStrong' : 'bodyStrong'}
        color={selected ? colors.onBrand : colors.brand}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const s = StyleSheet.create({
  choice: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  pill: {
    minHeight: 38,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  pressed: { opacity: 0.8 },
});

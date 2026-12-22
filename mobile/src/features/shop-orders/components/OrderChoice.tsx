import { Pressable, StyleSheet } from 'react-native';
import { colors, radius, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

export function OrderChoice({ label, selected, onPress, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.choice, selected && s.selected]}
    >
      <AppText variant="bodyStrong" color={selected ? colors.onBrand : colors.brand}>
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
  },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
});

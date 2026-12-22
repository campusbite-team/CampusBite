import { Pressable, StyleSheet, View } from 'react-native';
import { colors, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** Tên món, để trình đọc màn hình nói "Giảm số lượng Bún bò". */
  label: string;
};

/** CB/Control/Quantity: nút trừ viền, số ở giữa, nút cộng nền xanh; mỗi nút 48dp. */
export function QuantityStepper({ value, min, max, onChange, disabled, label }: Props) {
  const canDec = !disabled && value > min;
  const canInc = !disabled && value < max;
  return (
    <View
      style={s.row}
      accessibilityRole="adjustable"
      accessibilityLabel={`Số lượng ${label}`}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && canInc) onChange(value + 1);
        if (e.nativeEvent.actionName === 'decrement' && canDec) onChange(value - 1);
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Giảm số lượng ${label}`}
        accessibilityState={{ disabled: !canDec }}
        disabled={!canDec}
        onPress={() => onChange(value - 1)}
        style={({ pressed }) => [s.button, s.minus, pressed && s.pressed]}
      >
        <Icon name="minus" color={canDec ? colors.ink : colors.disabled} />
      </Pressable>
      <AppText variant="button" style={s.value}>
        {value}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tăng số lượng ${label}`}
        accessibilityState={{ disabled: !canInc }}
        disabled={!canInc}
        onPress={() => onChange(value + 1)}
        style={({ pressed }) => [s.button, canInc ? s.plus : s.plusOff, pressed && s.pressed]}
      >
        <Icon name="plus" color={canInc ? colors.onBrand : colors.disabled} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minus: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  plus: { backgroundColor: colors.brand },
  plusOff: { backgroundColor: colors.border },
  value: { width: 54, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});

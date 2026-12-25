import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Khi bấm giảm ở mức min, hiện nút thùng rác và gọi hàm này để bỏ món ngay. */
  onRemove?: () => void;
  compact?: boolean;
  disabled?: boolean;
  /** Tên món, để trình đọc màn hình nói "Giảm số lượng Bún bò". */
  label: string;
};

/** CB/Control/Quantity: hỗ trợ cả bản đầy đủ (48dp) lẫn bản gọn trên thẻ món / dòng giỏ. */
export function QuantityStepper({
  value,
  min,
  max,
  onChange,
  onRemove,
  compact = false,
  disabled,
  label,
}: Props) {
  const removeAtMin = !disabled && !!onRemove && value <= min;
  const canDec = !disabled && (value > min || removeAtMin);
  const canInc = !disabled && value < max;
  const decPress = () => {
    if (removeAtMin) onRemove?.();
    else onChange(value - 1);
  };

  return (
    <View
      style={[s.row, compact && s.compactRow]}
      accessibilityRole="adjustable"
      accessibilityLabel={`Số lượng ${label}`}
      accessibilityValue={{ min: onRemove ? 0 : min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && canInc) onChange(value + 1);
        if (e.nativeEvent.actionName === 'decrement' && canDec) decPress();
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={removeAtMin ? `Bỏ ${label} khỏi giỏ` : `Giảm số lượng ${label}`}
        accessibilityState={{ disabled: !canDec }}
        disabled={!canDec}
        hitSlop={compact ? 8 : undefined}
        onPress={decPress}
        style={({ pressed }) => [compact ? s.compactBtn : s.button, s.minus, pressed && s.pressed]}
      >
        <Icon
          name={removeAtMin ? 'trash' : 'minus'}
          size={compact ? 16 : 20}
          color={removeAtMin ? colors.danger : canDec ? colors.ink : colors.disabled}
        />
      </Pressable>
      <AppText
        variant={compact ? 'bodyStrong' : 'button'}
        style={compact ? s.compactValue : s.value}
      >
        {value}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tăng số lượng ${label}`}
        accessibilityState={{ disabled: !canInc }}
        disabled={!canInc}
        hitSlop={compact ? 8 : undefined}
        onPress={() => onChange(value + 1)}
        style={({ pressed }) => [
          compact ? s.compactBtn : s.button,
          canInc ? s.plus : s.plusOff,
          pressed && s.pressed,
        ]}
      >
        <Icon
          name="plus"
          size={compact ? 16 : 20}
          color={canInc ? colors.onBrand : colors.disabled}
        />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  compactRow: { gap: 2 },
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minus: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  plus: { backgroundColor: colors.brand },
  plusOff: { backgroundColor: colors.border },
  value: { width: 44, textAlign: 'center' },
  compactValue: { minWidth: 28, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});

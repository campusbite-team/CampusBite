import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, shadows, space } from '../theme';
import { AppText } from './AppText';

type Option<T extends string> = { key: T; label: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Thanh chuyển tab dạng viên thuốc liền khối, quen thuộc trên cả Android và iOS. */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={s.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            android_ripple={{ color: 'rgba(66,91,154,0.08)' }}
            onPress={() => onChange(option.key)}
            style={({ pressed }) => [
              s.item,
              selected && s.itemSelected,
              !selected && pressed && s.pressed,
            ]}
          >
            <AppText
              variant={selected ? 'bodyStrong' : 'body'}
              color={selected ? colors.brand : colors.muted}
              numberOfLines={1}
              style={s.label}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.cream,
    borderRadius: radius.control,
    padding: space.xs,
    gap: space.xs,
  },
  item: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    overflow: 'hidden',
  },
  itemSelected: {
    backgroundColor: colors.card,
    ...shadows.card,
  },
  label: { alignSelf: 'stretch', textAlign: 'center' },
  pressed: { opacity: 0.75 },
});

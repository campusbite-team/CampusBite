import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '../theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';

type Props = {
  icon: IconName;
  label: string;
  value?: string;
  onPress: () => void;
  /** Render dạng hàng gọn không viền để xếp nhiều dòng trong cùng một Card nhóm. */
  grouped?: boolean;
  tone?: 'default' | 'danger';
  badge?: number;
};

/** CB/Card/Setting: dòng bấm được, mũi tên phải. Hỗ trợ cả dạng thẻ đơn lẫn danh sách nhóm. */
export function SettingRow({
  icon,
  label,
  value,
  onPress,
  grouped = false,
  tone = 'default',
  badge,
}: Props) {
  const danger = tone === 'danger';
  const iconColor = danger ? colors.danger : colors.brand;
  const labelColor = danger ? colors.danger : colors.ink;
  const inner = (
    <View style={[s.row, grouped && s.groupedRow]}>
      <View style={[s.iconBox, danger && s.iconBoxDanger]}>
        <Icon name={icon} size={20} color={iconColor} />
      </View>
      <View style={s.text}>
        <AppText variant="bodyStrong" color={labelColor}>
          {label}
        </AppText>
        {value && (
          <AppText variant="caption" color={colors.muted} numberOfLines={1}>
            {value}
          </AppText>
        )}
      </View>
      {badge !== undefined && badge > 0 && (
        <View style={s.badge}>
          <AppText variant="captionStrong" color={colors.onBrand}>
            {badge > 99 ? '99+' : badge}
          </AppText>
        </View>
      )}
      {!danger && <Icon name="chevronRight" size={18} color={colors.muted} />}
    </View>
  );

  if (grouped) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        android_ripple={{ color: 'rgba(66,91,154,0.08)' }}
        onPress={onPress}
        style={({ pressed }) => [pressed && s.pressed]}
      >
        {inner}
      </Pressable>
    );
  }

  return (
    <Card rounded="control" onPress={onPress} accessibilityLabel={label}>
      {inner}
    </Card>
  );
}

const s = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  groupedRow: {
    minHeight: 56,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.chip,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxDanger: {
    backgroundColor: colors.dangerSoft,
  },
  text: { flex: 1, gap: 2 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  pressed: { backgroundColor: colors.subtle },
});

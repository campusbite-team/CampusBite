import { StyleSheet, View } from 'react-native';
import { colors, space } from '../theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';

type Props = { icon: IconName; label: string; value?: string; onPress: () => void };

/** CB/Card/Setting: dòng bấm được, cao 64, mũi tên phải. */
export function SettingRow({ icon, label, value, onPress }: Props) {
  return (
    <Card rounded="control" onPress={onPress} accessibilityLabel={label} style={s.row}>
      <Icon name={icon} color={colors.brand} />
      <View style={s.text}>
        <AppText variant="bodyStrong">{label}</AppText>
        {value && (
          <AppText variant="caption" color={colors.muted} numberOfLines={1}>
            {value}
          </AppText>
        )}
      </View>
      <Icon name="chevronRight" size={20} color={colors.brand} />
    </Card>
  );
}

const s = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  text: { flex: 1, gap: 2 },
});

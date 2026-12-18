import { StyleSheet, View } from 'react-native';
import { colors, space } from '../theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';

type Props = { title: string; detail: string; icon?: IconName; onPress?: () => void };

/** CB/Card/Notice: nền kem, icon tròn bên trái. */
export function NoticeCard({ title, detail, icon = 'alert', onPress }: Props) {
  return (
    <Card tone="cream" rounded="control" onPress={onPress} style={s.row}>
      <Icon name={icon} color={colors.brand} />
      <View style={s.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" color={colors.muted}>
          {detail}
        </AppText>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, padding: space.lg, alignItems: 'flex-start' },
  text: { flex: 1, gap: space.xs },
});

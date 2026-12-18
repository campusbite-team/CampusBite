import { Pressable, StyleSheet, View } from 'react-native';
import { colors, touchTarget } from '../theme';
import { AppText } from './AppText';

type Props = { title: string; action?: { label: string; onPress: () => void } };

/** CB/Text/Section: tiêu đề nhóm và liên kết "Xem tất cả" bên phải. */
export function SectionHeader({ title, action }: Props) {
  return (
    <View style={s.row}>
      <AppText variant="section" accessibilityRole="header" style={s.title}>
        {title}
      </AppText>
      {action && (
        <Pressable accessibilityRole="link" onPress={action.onPress} hitSlop={12} style={s.action}>
          <AppText variant="captionStrong" color={colors.brand}>
            {action.label}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  title: { flex: 1 },
  action: { minHeight: touchTarget / 2, justifyContent: 'center' },
});

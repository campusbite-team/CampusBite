import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = { title: string; onBack?: () => void };

/** CB/Navigation/Header: cao 64, nút quay lại 24px nằm trong vùng chạm 48dp. */
export function ScreenHeader({ title, onBack }: Props) {
  return (
    <View style={s.row}>
      {onBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          hitSlop={8}
          onPress={onBack}
          style={s.back}
        >
          <Icon name="back" color={colors.brand} />
        </Pressable>
      )}
      <AppText variant="title" accessibilityRole="header" numberOfLines={1} style={s.title}>
        {title}
      </AppText>
    </View>
  );
}

const s = StyleSheet.create({
  row: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.screen },
  back: {
    width: touchTarget,
    height: touchTarget,
    marginLeft: -12,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
});

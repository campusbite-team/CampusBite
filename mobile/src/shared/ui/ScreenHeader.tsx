import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backIcon?: 'back' | 'x';
  right?: ReactNode;
};

/** CB/Navigation/Header: thanh tiêu đề chuẩn mobile (56dp), hỗ trợ nút quay lại và action góc phải. */
export function ScreenHeader({ title, subtitle, onBack, backIcon = 'back', right }: Props) {
  return (
    <View style={s.row}>
      {onBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backIcon === 'x' ? 'Đóng' : 'Quay lại'}
          android_ripple={{ color: colors.cream, borderless: true, radius: 24 }}
          hitSlop={8}
          onPress={onBack}
          style={({ pressed }) => [s.back, pressed && s.pressed]}
        >
          <Icon name={backIcon} color={colors.brand} />
        </Pressable>
      )}
      <View style={s.titleWrap}>
        <AppText variant="title" accessibilityRole="header" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle && (
          <AppText variant="caption" color={colors.muted} numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>
      {right && <View style={s.right}>{right}</View>}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.screen,
    paddingVertical: space.xs,
    gap: space.xs,
  },
  back: {
    width: touchTarget,
    height: touchTarget,
    marginLeft: -12,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  titleWrap: { flex: 1 },
  right: { marginRight: -8, flexDirection: 'row', alignItems: 'center' },
  pressed: { opacity: 0.7 },
});

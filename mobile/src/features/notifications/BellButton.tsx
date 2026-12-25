import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, touchTarget } from '../../shared/theme';
import { Icon } from '../../shared/ui/Icon';
import { useCurrentUser } from '../auth/session';
import { inbox } from './api';

/** Nút chuông thông báo ở góc trên phải màn chính, có chấm hồng khi còn tin chưa đọc. */
export function BellButton() {
  const user = useCurrentUser();
  if (!user) return null;
  return <BellWithBadge id={user.id} role={user.role} />;
}

function BellWithBadge({ id, role }: { id: string; role: 'STUDENT' | 'SHOP' }) {
  const query = useInfiniteQuery(inbox({ id, role }));
  const unread = query.data?.pages.some((page) => page.items.some((item) => !item.isRead)) ?? false;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? 'Thông báo, có tin chưa đọc' : 'Thông báo'}
      android_ripple={{ color: colors.cream, borderless: true, radius: 24 }}
      hitSlop={6}
      onPress={() => router.navigate('/notifications')}
      style={({ pressed }) => [s.button, pressed && s.pressed]}
    >
      <Icon name="bell" size={22} color={colors.brand} />
      {unread && <View style={s.dot} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.pink,
    borderWidth: 1.5,
    borderColor: colors.canvas,
  },
  pressed: { opacity: 0.7 },
});

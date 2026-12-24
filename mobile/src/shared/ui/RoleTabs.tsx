import type { Href } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { forwardRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type TabItem = { name: string; href: Href; label: string; icon: IconName; badge?: number };

/** Thanh tab dưới đáy cho một vai trò (CB/Navigation/Student, CB/Navigation/Shop). */
export function RoleTabs({ tabs }: { tabs: TabItem[] }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot style={Platform.OS === 'web' ? s.webSlot : undefined} />
      <TabList style={[s.bar, { paddingBottom: Math.max(bottom, 8) }]}>
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
            <TabButton label={tab.label} icon={tab.icon} badge={tab.badge} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

type ButtonProps = TabTriggerSlotProps & { label: string; icon: IconName; badge?: number };

const TabButton = forwardRef<View, ButtonProps>(function TabButton(
  { label, icon, badge, isFocused, ...rest },
  ref,
) {
  return (
    <Pressable
      {...rest}
      ref={ref}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={s.tab}
    >
      <View style={[s.pill, isFocused && s.pillActive]}>
        <Icon name={icon} color={isFocused ? colors.brand : colors.muted} />
        {badge !== undefined && badge > 0 && (
          <View style={s.badge}>
            <AppText variant="captionStrong" color={colors.onBrand} style={s.badgeText}>
              {badge}
            </AppText>
          </View>
        )}
      </View>
      <AppText
        variant={isFocused ? 'captionStrong' : 'caption'}
        color={isFocused ? colors.brand : colors.muted}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
  );
});

const s = StyleSheet.create({
  // Chỉ cho web: TabSlot mặc định flexShrink 0 nên trên web màn dài đẩy thanh tab ra khỏi màn hình.
  // Ghi rõ từng thuộc tính vì react-native-web ưu tiên thuộc tính riêng hơn `flex` viết gộp.
  // Android/iOS không cần: TabSlot native đã co giãn đúng, nên giữ style mặc định ở đó.
  webSlot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  tab: { flex: 1, minHeight: touchTarget, alignItems: 'center', gap: 4 },
  pill: {
    width: 56,
    height: 32,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: colors.cream },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
  },
});

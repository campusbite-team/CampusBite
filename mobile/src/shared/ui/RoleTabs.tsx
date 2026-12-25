import type { Href } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { forwardRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadows, touchTarget } from '../theme';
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
      android_ripple={{ color: colors.cream, borderless: true, radius: 36 }}
      style={({ pressed }) => [s.tab, pressed && s.pressed]}
    >
      <View style={s.pillWrap}>
        <View style={[s.pill, isFocused && s.pillActive]}>
          <Icon name={icon} size={22} color={isFocused ? colors.brand : colors.muted} />
        </View>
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
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 8,
    ...shadows.bar,
  },
  tab: { flex: 1, minHeight: touchTarget, alignItems: 'center', gap: 3 },
  pillWrap: {
    width: 64,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    width: 64,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'transparent',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: 'rgba(66, 91, 154, 0.12)' },
  badge: {
    position: 'absolute',
    top: -4,
    right: 6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
  },
  pressed: { opacity: 0.75 },
});

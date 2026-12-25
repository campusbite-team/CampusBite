import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { colors, radius, shadows, space, touchTarget } from '../theme';
import { AppText } from './AppText';

type ToastAction = { label: string; onPress: () => void };
type ToastItem = { id: number; message: string; action?: ToastAction; durationMs: number };

let nextId = 1;
const useToastStore = create<{ current: ToastItem | null }>(() => ({ current: null }));

/** Hiện thông báo nổi ngắn kiểu Snackbar ở đáy màn hình, có thể kèm nút hoàn tác. */
export function showToast({
  message,
  action,
  durationMs,
}: {
  message: string;
  action?: ToastAction;
  durationMs?: number;
}) {
  const id = nextId++;
  useToastStore.setState({
    current: { id, message, action, durationMs: durationMs ?? (action ? 4200 : 2800) },
  });
}

export function dismissToast() {
  useToastStore.setState({ current: null });
}

export function ToastHost() {
  const current = useToastStore((state) => state.current);
  const { bottom } = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!current) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      if (useToastStore.getState().current?.id === current.id) dismissToast();
    }, current.durationMs);
    return () => clearTimeout(timer);
  }, [current, anim]);

  if (!current) return null;

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });

  return (
    <View
      pointerEvents="box-none"
      style={[s.wrap, { bottom: Math.max(bottom, space.md) + 72 }]}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={[s.pill, { opacity: anim, transform: [{ translateY }] }]}>
        <AppText variant="body" color={colors.onBrand} style={s.message} numberOfLines={2}>
          {current.message}
        </AppText>
        {current.action && (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              const fn = current.action?.onPress;
              dismissToast();
              fn?.();
            }}
            style={({ pressed }) => [s.action, pressed && s.pressed]}
          >
            <AppText variant="bodyStrong" color={colors.sky}>
              {current.action.label}
            </AppText>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: space.screen,
    right: space.screen,
    zIndex: 50,
    alignItems: 'center',
  },
  pill: {
    width: '100%',
    maxWidth: 480,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.ink,
    borderRadius: radius.control,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    ...shadows.fab,
  },
  message: { flex: 1 },
  action: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  pressed: { opacity: 0.7 },
});

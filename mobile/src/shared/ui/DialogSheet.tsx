import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, touchTarget } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';

/** Tấm trượt đáy chuẩn mobile: có thanh kéo, chạm vùng tối để đóng, nút × ở góc phải. */
export function DialogSheet({
  title,
  busy = false,
  closeLabel = 'Quay lại',
  showCloseButton = true,
  onClose,
  children,
}: {
  title: string;
  busy?: boolean;
  closeLabel?: string;
  showCloseButton?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  // Android báo sai chiều cao khi bàn phím đóng nên chỉ né khi đang mở, giống CheckoutScreen.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  useEffect(() => {
    Animated.spring(slide, {
      toValue: 1,
      damping: 24,
      stiffness: 240,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [slide]);

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [280, 0] });

  return (
    <Modal transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng hộp thoại"
          disabled={busy}
          onPress={onClose}
          style={s.scrim}
        />
        <Animated.View accessibilityViewIsModal style={[s.sheet, { transform: [{ translateY }] }]}>
          <View style={s.handleWrap}>
            <View style={s.handle} />
          </View>
          <View style={s.header}>
            <AppText variant="title" accessibilityRole="header" style={s.title}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              disabled={busy}
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [s.closeIcon, pressed && s.pressed]}
            >
              <Icon name="x" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              s.content,
              { paddingBottom: Math.max(bottom, space.lg) + space.md },
            ]}
          >
            {children}
            {showCloseButton && (
              <Button label={closeLabel} variant="secondary" disabled={busy} onPress={onClose} />
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.ink, opacity: 0.42 },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  handleWrap: { alignItems: 'center', paddingTop: space.sm + 2, paddingBottom: space.xs },
  handle: { width: 36, height: 4, borderRadius: radius.pill, backgroundColor: colors.border },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.screen,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  title: { flex: 1 },
  closeIcon: {
    width: touchTarget,
    height: touchTarget,
    marginRight: -12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  pressed: { opacity: 0.6 },
  content: { paddingHorizontal: space.screen, paddingTop: space.xs, gap: space.md },
});

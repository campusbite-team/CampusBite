import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** Vùng cuộn của biểu mẫu, tự co lại khi bàn phím mở để không che ô nhập và nút gửi. */
export function FormScroll({ children }: { children: ReactNode }) {
  // Android báo sai chiều cao khi bàn phím đóng, để lại khoảng trống dưới nút; chỉ né khi đang mở.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return (
    <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.flex}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function FormError({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.failure}>
      <Icon name="alert" size={18} color={colors.danger} />
      <AppText color={colors.danger} style={s.flex}>
        {message}
      </AppText>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: space.screen, gap: space.xl },
  failure: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    padding: space.md,
    borderRadius: radius.control,
    backgroundColor: colors.dangerSoft,
  },
});

import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';

/** Kiểu hộp thoại duy nhất của app: tấm trượt ở đáy màn hình, nút đóng nằm cuối. */
export function DialogSheet({
  title,
  busy = false,
  closeLabel = 'Quay lại',
  onClose,
  children,
}: {
  title: string;
  busy?: boolean;
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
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

  return (
    <Modal transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <KeyboardAvoidingView behavior="padding" enabled={typing} style={s.backdrop}>
        <View style={s.scrim} />
        <View accessibilityViewIsModal style={s.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {children}
            <Button label={closeLabel} variant="secondary" disabled={busy} onPress={onClose} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.ink, opacity: 0.4 },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  content: { padding: space.screen, paddingBottom: space.xxl, gap: space.md },
});

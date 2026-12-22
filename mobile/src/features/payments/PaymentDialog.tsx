import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';

export function PaymentDialog({
  title,
  busy,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <View style={s.backdrop}>
        <View style={s.scrim} />
        <View accessibilityViewIsModal style={s.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {children}
            <Button label="Quay lại" variant="secondary" disabled={busy} onPress={onClose} />
          </ScrollView>
        </View>
      </View>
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

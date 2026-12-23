import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { draftFiles } from '../../stores/draftFiles';
import { refreshDevice, usePushState } from './NotificationBridge';
import { dismissPrompt, promptAction, promptDismissed } from './prompt';

/** Hộp quyền đóng lại thì app cũng tự kiểm tra thêm một lượt; đợi lượt đó xong mới đọc kết quả. */
function checked() {
  return new Promise<void>((resolve) => {
    if (usePushState.getState().status !== 'busy') return resolve();
    const stop = usePushState.subscribe(({ status }) => {
      if (status === 'busy') return;
      stop();
      resolve();
    });
  });
}

/** Nói lợi ích của thông báo trước, người dùng bấm bật thì mới mở hộp xin quyền của Android. */
export function PushPrompt({ userId, benefit }: { userId: string; benefit: string }) {
  const action = promptAction(usePushState((state) => state.settled));
  const [dismissed, setDismissed] = useState(() => promptDismissed(draftFiles, userId));
  const [asking, setAsking] = useState(false);
  if (dismissed || !action) return null;

  function dismiss() {
    dismissPrompt(draftFiles, userId);
    setDismissed(true);
  }

  async function enable() {
    setAsking(true);
    await refreshDevice(true);
    await checked();
    setAsking(false);
    // Vừa từ chối trong hộp của Android thì cũng coi như "Để sau".
    if (promptAction(usePushState.getState().settled)) dismiss();
  }

  return (
    <Card tone="cream" style={s.card}>
      <AppText variant="section">Bật thông báo đơn hàng?</AppText>
      <AppText>{benefit}</AppText>
      {action === 'settings' && (
        <AppText color={colors.muted}>
          Thông báo đang bị chặn, bạn cần bật lại trong cài đặt của máy.
        </AppText>
      )}
      <View style={s.actions}>
        <Button label="Để sau" variant="secondary" style={s.button} onPress={dismiss} />
        {action === 'enable' ? (
          <Button
            label="Bật thông báo"
            style={s.button}
            loading={asking}
            onPress={() => void enable()}
          />
        ) : (
          <Button
            label="Mở cài đặt"
            style={s.button}
            onPress={() => void Linking.openSettings().catch(() => {})}
          />
        )}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  button: { flexGrow: 1 },
});

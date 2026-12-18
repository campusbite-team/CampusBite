import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Linking, Modal, StyleSheet, View } from 'react-native';
import { colors } from '../../shared/theme';
import { cancelOrder, isTransitionConflict } from './api';
import { localTime, statuses, type Order } from './model';
import type { StudentSession } from './session';
import { dialUrl, timeline } from './tracking';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { s } from './ui';

type Props = { order: Order; session: StudentSession; stale: boolean };

export default function OrderTracking({ order, session, stale }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [dialFailed, setDialFailed] = useState(false);
  const submitting = useRef(false);
  const cancel = useMutation({
    mutationFn: () => cancelOrder(session, order.id),
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    onSettled: () => {
      submitting.current = false;
    },
  });
  const pending = order.status === 'PENDING';
  const url = dialUrl(order);
  const steps = timeline(order);
  const conflict = isTransitionConflict(cancel.error);

  return (
    <Card style={s.card}>
      <AppText style={s.name} accessibilityRole="header">
        Tiến trình đơn hàng
      </AppText>
      <View>
        {steps.map(({ status, at, current }, index) => (
          <View
            key={status}
            style={styles.step}
            accessible
            accessibilityLabel={[
              statuses[status],
              current ? 'Hiện tại' : '',
              at ? localTime(at) : 'Chưa đến',
            ]
              .filter(Boolean)
              .join(', ')}
          >
            <View style={styles.rail}>
              <View style={[styles.dot, at && styles.filled, current && styles.current]}>
                <AppText style={at ? s.buttonText : s.caption}>
                  {at && !current ? '✓' : index + 1}
                </AppText>
              </View>
              {index < steps.length - 1 && (
                <View style={[styles.connector, steps[index + 1].at && styles.filled]} />
              )}
            </View>
            <View style={[s.flex, styles.label, index < steps.length - 1 && styles.spacing]}>
              <AppText style={[s.body, !at && styles.future, current && s.link]}>
                {statuses[status]}
              </AppText>
              {at && <AppText style={s.caption}>{localTime(at)}</AppText>}
            </View>
          </View>
        ))}
      </View>
      {url && (
        <Button
          label="Gọi quán"
          onPress={() => {
            setDialFailed(false);
            void Linking.openURL(url).catch(() => setDialFailed(true));
          }}
        />
      )}
      {url && dialFailed && (
        <AppText accessibilityRole="alert" style={s.body}>
          Không mở được trình gọi điện. Số quán là {order.shopPhone}.
        </AppText>
      )}
      {cancel.isError && order.status !== 'CANCELLED' && (
        <AppText accessibilityRole="alert" style={s.body}>
          {conflict
            ? 'Không thể hủy vì đơn đã chuyển trạng thái.'
            : 'Chưa xác nhận được kết quả hủy. Kiểm tra lại trạng thái đơn trước khi thử lại.'}
        </AppText>
      )}
      {confirming && !pending && (
        <AppText accessibilityRole="alert" style={s.body}>
          Đơn đã chuyển trạng thái nên không thể hủy.
        </AppText>
      )}
      {pending &&
        (cancel.isPending ? (
          <AppText style={s.body}>Đang gửi yêu cầu hủy…</AppText>
        ) : (
          <Button
            variant="danger"
            disabled={stale}
            label={stale ? 'Cập nhật đơn trước khi hủy' : 'Hủy đơn'}
            onPress={() => {
              cancel.reset();
              setConfirming(true);
            }}
          />
        ))}
      <Modal
        transparent
        visible={pending && confirming}
        animationType="fade"
        onRequestClose={() => setConfirming(false)}
      >
        <View style={styles.overlay}>
          <Card style={[s.card, styles.dialog]} accessibilityViewIsModal>
            <AppText style={s.title} accessibilityRole="header">
              Hủy đơn {order.code}?
            </AppText>
            <AppText style={s.body}>
              Bạn chỉ có thể hủy khi quán chưa nhận đơn. Sau khi hủy, bạn sẽ cần đặt lại nếu muốn
              mua các món này.
            </AppText>
            <Button label="Giữ đơn" onPress={() => setConfirming(false)} />
            {stale ? (
              <AppText style={s.body}>Cần cập nhật lại đơn trước khi hủy.</AppText>
            ) : (
              <Button
                variant="danger"
                label="Xác nhận hủy"
                onPress={() => {
                  if (submitting.current) return;
                  submitting.current = true;
                  setConfirming(false);
                  cancel.mutate();
                }}
              />
            )}
          </Card>
        </View>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center' },
  dot: {
    height: 28,
    width: 28,
    borderRadius: 14,
    backgroundColor: colors.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: { width: 2, flex: 1, minHeight: 14, backgroundColor: colors.border },
  filled: { backgroundColor: colors.brand },
  current: { borderColor: colors.sky, borderWidth: 3, backgroundColor: colors.brand },
  future: { color: colors.muted },
  label: { paddingTop: 4 },
  spacing: { paddingBottom: 12 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(34,48,82,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: { width: '100%', maxWidth: 400 },
});

import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { queryClient } from '../../shared/api/client';
import { colors, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import { useRole } from '../../stores/role';
import { localTime, statuses } from '../orders/model';
import { useOrderSession, type Session } from '../orders/session';
import type { Notice } from './api';
import { delivery, type Alert } from './delivery';
import { deviceSync, type DeviceState } from './device';
import { device } from './platform';

export function matchesRole(actor: Session | null, role: string) {
  return actor?.user.role.toLowerCase() === role;
}

function active() {
  const actor = useOrderSession.getState().actor;
  return matchesRole(actor, useRole.getState().role) ? actor : null;
}

export const usePushState = create<{ status: DeviceState }>(() => ({
  status: device ? 'ask' : 'unsupported',
}));
const sync = device ? deviceSync(device) : null;
export function refreshDevice(ask = false) {
  return sync?.(active(), (status) => usePushState.setState({ status }), ask);
}

const useAlert = create<{ alert: Alert | null }>(() => ({ alert: null }));
const actions = delivery(
  active,
  (alert) => useAlert.setState({ alert }),
  (actor, id) => {
    if (actor.user.role === 'SHOP')
      router.navigate({ pathname: '/shop-order/[id]', params: { id } });
    else router.navigate({ pathname: '/orders/[id]', params: { id } });
  },
);
const update = (alert: Alert | null) => useAlert.setState({ alert });
export function openNotice(item: Notice) {
  void actions.handle({ eventId: item.id, orderId: item.orderId, type: item.type }, 'manual');
}

export function NotificationBridge() {
  const role = useRole((s) => s.role);
  const actor = useOrderSession((s) => s.actor);
  const alert = useAlert((s) => s.alert);
  const inset = useSafeAreaInsets();
  useEffect(() => {
    let previous = active();
    function changed() {
      const next = active();
      if (previous === next) return;
      if (previous) actions.reset();
      previous = next;
      void refreshDevice();
      void actions.ready();
    }
    const unsub = useOrderSession.subscribe(changed);
    const unrole = useRole.subscribe(changed);
    const stop = device?.listen(
      (data) => {
        if (AppState.currentState === 'active') void actions.handle(data, 'receive');
      },
      (data) => void actions.handle(data, 'tap'),
      () => void refreshDevice(),
    );
    const focus = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshDevice();
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    });
    void refreshDevice();
    void actions.ready();
    return () => {
      unsub();
      unrole();
      stop?.();
      focus.remove();
    };
  }, []);
  useEffect(() => {
    if (!alert?.order) return;
    const timer = setTimeout(() => update(null), 8000);
    return () => clearTimeout(timer);
  }, [alert]);
  if (!alert || !matchesRole(actor, role)) return null;
  const { push, order } = alert;
  return (
    <View style={[s.container, { top: inset.top + space.sm }]} accessibilityLiveRegion="polite">
      <Card style={s.card}>
        <Pressable
          style={s.body}
          accessibilityRole="button"
          onPress={() => void actions.handle(push, 'manual')}
        >
          <AppText variant="bodyStrong">
            {order ? 'Đơn ' + order.code + ' · ' + statuses[order.status] : 'Chưa mở được đơn hàng'}
          </AppText>
          <AppText color={colors.brand}>
            {order
              ? (order.status === 'PREPARING' && order.etaAt
                  ? 'Dự kiến ' + localTime(order.etaAt) + ' · '
                  : '') + 'Xem đơn'
              : 'Kiểm tra mạng và tài khoản · Thử lại'}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng thông báo"
          style={s.close}
          onPress={() => update(null)}
        >
          <AppText color={colors.brand} variant="bodyStrong">
            Đóng
          </AppText>
        </Pressable>
      </Card>
    </View>
  );
}
const s = StyleSheet.create({
  container: { position: 'absolute', left: space.lg, right: space.lg, zIndex: 10, elevation: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    borderColor: colors.brand,
  },
  body: { flex: 1, gap: space.xs, paddingVertical: space.md },
  close: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

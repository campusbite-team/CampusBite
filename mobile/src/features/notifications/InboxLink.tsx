import { router } from 'expo-router';
import { SettingRow } from '../../shared/ui/SettingRow';
import { useRole } from '../../stores/role';
import { useOrderSession } from '../orders/session';
import { matchesRole } from './NotificationBridge';

export function InboxLink() {
  const actor = useOrderSession((s) => s.actor);
  const role = useRole((s) => s.role);
  if (!matchesRole(actor, role)) return null;
  return (
    <SettingRow
      icon="inbox"
      label="Thông báo đơn hàng"
      value="Xem cập nhật và cài đặt thông báo"
      onPress={() => router.navigate('/notifications')}
    />
  );
}

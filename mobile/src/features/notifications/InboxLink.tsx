import { router } from 'expo-router';
import { SettingRow } from '../../shared/ui/SettingRow';

export function InboxLink() {
  return (
    <SettingRow
      icon="inbox"
      label="Thông báo đơn hàng"
      value="Xem cập nhật và cài đặt thông báo"
      onPress={() => router.navigate('/notifications')}
    />
  );
}

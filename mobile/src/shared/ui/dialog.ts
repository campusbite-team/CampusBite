import { Alert, Platform } from 'react-native';

type ConfirmOptions = { title: string; message: string; confirm: string; cancel?: string };

/**
 * Hỏi xác nhận trước thao tác làm mất dữ liệu. Trả về true khi người dùng đồng ý.
 * react-native-web không hiện Alert nên bản web dùng window.confirm của trình duyệt.
 */
export function confirmAction({ title, message, confirm, cancel = 'Huỷ' }: ConfirmOptions) {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirm, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Thông báo một chiều, chỉ có nút đóng. */
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

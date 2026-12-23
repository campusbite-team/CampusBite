import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { ApiFailure, FailureKind } from '../api/errors';
import { colors, space } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

type Copy = { icon: IconName; title: string; detail: string; action?: string };

const failureCopy: Record<FailureKind, Copy> = {
  offline: {
    icon: 'offline',
    title: 'Chưa có kết nối mạng',
    detail: 'Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.',
    action: 'Thử kết nối lại',
  },
  timeout: {
    icon: 'alert',
    title: 'Máy chủ phản hồi chậm',
    detail: 'Yêu cầu mất quá nhiều thời gian. Vui lòng thử lại sau ít phút.',
    action: 'Thử lại',
  },
  server: {
    icon: 'alert',
    title: 'Máy chủ đang gặp sự cố',
    detail: 'Không phải lỗi của bạn. Vui lòng thử lại sau ít phút.',
    action: 'Thử lại',
  },
  auth: {
    icon: 'lock',
    title: 'Cần đăng nhập lại',
    detail: 'Phiên đăng nhập đã hết hạn hoặc tài khoản không có quyền xem mục này.',
  },
  request: {
    icon: 'alert',
    title: 'Không xử lý được yêu cầu',
    detail: 'Dữ liệu có thể đã thay đổi. Tải lại để xem thông tin mới nhất.',
    action: 'Tải lại',
  },
  contract: {
    icon: 'alert',
    title: 'Dữ liệu nhận về không hợp lệ',
    detail: 'Ứng dụng và máy chủ đang lệch phiên bản. Hãy cập nhật ứng dụng.',
    action: 'Thử lại',
  },
  config: {
    icon: 'alert',
    title: 'Thiếu cấu hình máy chủ',
    detail: 'Đặt EXPO_PUBLIC_API_URL trong mobile/.env rồi khởi động lại Metro.',
  },
  canceled: { icon: 'alert', title: 'Đã hủy yêu cầu', detail: 'Kéo xuống để tải lại.' },
  unknown: {
    icon: 'alert',
    title: 'Đã có lỗi xảy ra',
    detail: 'Vui lòng thử lại.',
    action: 'Thử lại',
  },
};

type Props =
  | { state: 'loading'; label?: string }
  | { state: 'empty'; title: string; detail?: string; icon?: IconName; action?: Action }
  | { state: 'failure'; failure: ApiFailure; onRetry?: () => void; retrying?: boolean };

type Action = { label: string; onPress: () => void };

/** Trạng thái tải / rỗng / lỗi dùng chung (CB/State/Empty, CB/State/Offline). */
export function StateView(props: Props) {
  if (props.state === 'loading') {
    return (
      <View style={s.wrap} accessibilityRole="progressbar" accessibilityLabel={props.label}>
        <ActivityIndicator color={colors.brand} size="large" />
        {props.label && (
          <AppText color={colors.muted} style={s.center}>
            {props.label}
          </AppText>
        )}
      </View>
    );
  }
  const copy: Copy =
    props.state === 'empty'
      ? { icon: props.icon ?? 'inbox', title: props.title, detail: props.detail ?? '' }
      : failureCopy[props.failure.kind];
  const action =
    props.state === 'empty'
      ? props.action
      : copy.action && props.onRetry
        ? { label: copy.action, onPress: props.onRetry }
        : undefined;
  return (
    <View style={s.wrap} accessibilityLiveRegion="polite">
      <View style={s.badge}>
        <Icon name={copy.icon} size={32} color={colors.brand} />
      </View>
      <AppText variant="title" accessibilityRole="header" style={s.center}>
        {copy.title}
      </AppText>
      {!!copy.detail && (
        <AppText color={colors.muted} style={s.center}>
          {copy.detail}
        </AppText>
      )}
      {action && (
        <Button
          label={action.label}
          onPress={action.onPress}
          loading={props.state === 'failure' && props.retrying}
          style={s.action}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: space.xxl, gap: space.md },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  center: { textAlign: 'center', maxWidth: 318 },
  action: { alignSelf: 'stretch', marginTop: space.xl },
});

import { z } from 'zod';
import type { ApiFailure } from '../../shared/api/errors';

// Schema User, Session và Credentials trong docs/api/openapi.yaml.
export const userSchema = z.object({
  id: z.uuid(),
  email: z.string().min(1),
  role: z.enum(['STUDENT', 'SHOP']),
  shopId: z.uuid().optional(),
  defaultPickupPointId: z.uuid().optional(),
  name: z.string().min(1),
  phone: z.string(),
});

export const sessionSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresInSeconds: z.number().int().min(1),
  user: userSchema,
});

export type User = z.infer<typeof userSchema>;

/**
 * Phiên trong RAM. `accessToken` chỉ có sau khi đăng nhập hoặc làm mới thành công trong lần mở app
 * này: mở lại app mà mất mạng thì vẫn vào được, request đầu tiên sẽ làm mới.
 */
export type ActiveSession = { accessToken?: string; refreshToken: string; user: User };

/** Phần lưu trong kho bảo mật: refresh token và hồ sơ, không lưu access token (docs/api/issue-18.md). */
export const savedSessionSchema = z.object({ refreshToken: z.string().min(1), user: userSchema });

export function toActive(data: unknown): ActiveSession {
  const { accessToken, refreshToken, user } = sessionSchema.parse(data);
  return { accessToken, refreshToken, user };
}

export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export type CredentialErrors = { email?: string; password?: string };

/** Kiểm tra trước khi gửi để không tốn một lượt đăng nhập (server giới hạn số lần, trả 429). */
export function checkCredentials(email: string, password: string): CredentialErrors {
  const errors: CredentialErrors = {};
  const trimmed = email.trim();
  if (!trimmed) errors.email = 'Nhập email.';
  else if (trimmed.length > EMAIL_MAX || !z.email().safeParse(trimmed).success)
    errors.email = 'Email chưa đúng định dạng.';
  if (!password) errors.password = 'Nhập mật khẩu.';
  else if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX)
    errors.password = `Mật khẩu có từ ${PASSWORD_MIN} đến ${PASSWORD_MAX} ký tự.`;
  return errors;
}

/** Vai trò trên tài khoản quyết định khu vực được vào; app không tự đổi vai. */
export function homeOf(user: Pick<User, 'role'>) {
  return user.role === 'SHOP' ? '/shop' : '/student';
}

/** Câu báo lỗi đăng nhập theo `code`/loại lỗi, không dựa vào message của server. */
export function loginFailureMessage(failure: ApiFailure): string {
  if (failure.code === 'INVALID_CREDENTIALS' || failure.status === 401)
    return 'Email hoặc mật khẩu không đúng.';
  if (failure.status === 429 || failure.code === 'RATE_LIMITED')
    return 'Bạn đã thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
  switch (failure.kind) {
    case 'offline':
      return 'Chưa có kết nối mạng. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.';
    case 'timeout':
      return 'Máy chủ phản hồi chậm. Vui lòng thử lại.';
    case 'server':
      return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.';
    case 'request':
      return 'Email hoặc mật khẩu chưa đúng định dạng.';
    case 'contract':
      return 'Dữ liệu nhận về không hợp lệ. Hãy cập nhật ứng dụng.';
    case 'config':
      return 'Thiếu cấu hình máy chủ (EXPO_PUBLIC_API_URL).';
    default:
      return 'Chưa đăng nhập được. Vui lòng thử lại.';
  }
}

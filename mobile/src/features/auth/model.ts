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

export const NAME_MAX = 200;

/** Schema Register trong docs/api/openapi.yaml. Có `shop` thì server tạo tài khoản quán. */
export type Registration = {
  name: string;
  phone: string;
  email: string;
  password: string;
  shop?: { name: string; address: string };
};
export type RegistrationField = Exclude<keyof Registration, 'shop'> | 'shopName' | 'shopAddress';
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

/** Bỏ khoảng trắng thừa; số điện thoại chấp nhận cách viết 090 123 4567 và +84 901 234 567. */
export function normalizeRegistration(input: Registration): Registration {
  return {
    name: input.name.trim(),
    phone: input.phone.replace(/[\s.-]/g, '').replace(/^\+84/, '0'),
    email: input.email.trim(),
    password: input.password,
    ...(input.shop && {
      shop: { name: input.shop.name.trim(), address: input.shop.address.trim() },
    }),
  };
}

export function checkRegistration(input: Registration): RegistrationErrors {
  const { name, phone, email, password, shop } = normalizeRegistration(input);
  const errors: RegistrationErrors = {};
  if (shop && !shop.name) errors.shopName = 'Nhập tên quán.';
  if (shop && !shop.address) errors.shopAddress = 'Nhập địa chỉ quán.';
  if (!name) errors.name = 'Nhập họ tên.';
  else if (name.length > NAME_MAX) errors.name = `Họ tên có tối đa ${NAME_MAX} ký tự.`;
  if (!phone) errors.phone = 'Nhập số điện thoại.';
  else if (!/^0[0-9]{9}$/.test(phone))
    errors.phone = 'Số điện thoại có 10 chữ số và bắt đầu bằng 0.';
  return { ...errors, ...checkCredentials(email, password) };
}

/** Tài khoản đã được tạo nhưng bước đăng nhập ngay sau đó lỗi: không được đăng ký lại. */
export class SignInAfterRegisterError extends Error {
  constructor(readonly email: string) {
    super('Registered but not signed in');
  }
}

/** Vai trò trên tài khoản quyết định khu vực được vào; app không tự đổi vai. */
export function homeOf(user: Pick<User, 'role'>) {
  return user.role === 'SHOP' ? '/shop' : '/student';
}

export function registerFailureMessage(failure: ApiFailure): string {
  if (failure.code === 'EMAIL_IN_USE' || failure.status === 409)
    return 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng email khác.';
  if (failure.status === 429 || failure.code === 'RATE_LIMITED')
    return loginFailureMessage(failure);
  if (failure.kind === 'request') return 'Thông tin chưa đúng định dạng. Kiểm tra lại các ô trên.';
  if (failure.kind === 'unknown' || failure.kind === 'auth')
    return 'Chưa tạo được tài khoản. Vui lòng thử lại.';
  return loginFailureMessage(failure);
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

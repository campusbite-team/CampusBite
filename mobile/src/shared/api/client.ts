import { QueryClient } from '@tanstack/react-query';
import { create } from 'axios';
import { measurement } from '../analytics/runtime';
import { installAuth, type AuthHandlers } from './auth';
import { MissingApiUrlError } from './errors';
import { retryRead } from './retry';

export const api = create({ baseURL: process.env.EXPO_PUBLIC_API_URL, timeout: 10000 });

let authHandlers: AuthHandlers | null = null;
/** Phiên đăng nhập (features/auth/session.ts) đăng ký cách lấy và làm mới token ở đây. */
export function configureAuth(handlers: AuthHandlers) {
  authHandlers = handlers;
}
installAuth(api, () => authHandlers);
// Đăng ký sau installAuth: request được làm mới token rồi gửi lại chỉ được đếm một lần, theo kết quả
// cuối cùng (xem `observe` trong analytics/metrics.ts).
measurement.observe(api);

/** Gọi trước mỗi request; báo lỗi cấu hình rõ ràng thay vì để axios gọi nhầm sang host của app. */
export function requireApiUrl() {
  if (!api.defaults.baseURL) throw new MissingApiUrlError();
}

/**
 * - Đọc: thử lại khi lỗi tạm thời; khi mất mạng thì tạm dừng và tự tải lại lúc có mạng.
 * - Ghi: `networkMode: 'always'` để báo lỗi ngay khi mất mạng. Chế độ mặc định 'online' sẽ giữ
 *   mutation lại rồi TỰ GỬI khi có mạng, dễ tạo đơn trùng. Người dùng phải bấm gửi lại.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: retryRead, staleTime: 30000 },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}

export const queryClient = createQueryClient();

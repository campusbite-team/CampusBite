import { isAxiosError, type AxiosInstance } from 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Không gắn token và không tự làm mới phiên: dùng cho /auth/login, /auth/register, /auth/refresh. */
    skipAuth?: boolean;
    /** Đã gửi lại một lần sau khi làm mới phiên. */
    authRetried?: boolean;
    /** Đời phiên lúc gửi request (xem AuthHandlers.epoch). */
    authEpoch?: number;
  }
}

export type AuthHandlers = {
  accessToken: () => string | undefined;
  /** Đổi mỗi lần đăng nhập/đăng xuất; request của đời phiên cũ không được gửi lại. */
  epoch: () => number;
  /**
   * Đổi refresh token lấy token mới. Trả token mới, hoặc `undefined` khi phiên đã hết hạn (phía
   * phiên tự đăng xuất) hoặc request thuộc đời phiên cũ. Lỗi mạng thì ném lỗi để màn hình hiện
   * "mất mạng".
   */
  refresh: (
    rejectedToken: string | undefined,
    requestEpoch: number | undefined,
  ) => Promise<string | undefined>;
};

function bearer(value: unknown) {
  return typeof value === 'string' && value.startsWith('Bearer ') ? value.slice(7) : undefined;
}

/**
 * Gắn Bearer token vào mọi request của axios chung. Gặp 401 thì làm mới phiên rồi gửi lại đúng một
 * lần; nhiều request cùng 401 chỉ làm mới một lần (phía phiên gộp lại), vì refresh token chỉ dùng
 * được một lần.
 */
export function installAuth(instance: AxiosInstance, handlers: () => AuthHandlers | null) {
  instance.interceptors.request.use((config) => {
    const auth = handlers();
    if (!config.skipAuth && auth) {
      config.authEpoch ??= auth.epoch();
      const token = auth.accessToken();
      if (token && !config.headers.has('Authorization'))
        config.headers.set('Authorization', 'Bearer ' + token);
    }
    return config;
  });

  instance.interceptors.response.use(undefined, async (error: unknown) => {
    const auth = handlers();
    if (!auth || !isAxiosError(error) || error.response?.status !== 401) throw error;
    const config = error.config;
    if (!config || config.skipAuth || config.authRetried) throw error;
    const rejected = bearer(config.headers.get('Authorization'));
    const token = await auth.refresh(rejected, config.authEpoch);
    if (!token) throw error;
    config.authRetried = true;
    config.headers.set('Authorization', 'Bearer ' + token);
    return instance.request(config);
  });
}

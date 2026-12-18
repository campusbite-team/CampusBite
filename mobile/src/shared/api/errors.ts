import { isAxiosError, isCancel } from 'axios';
import { ZodError, z } from 'zod';

/**
 * Cách màn hình hiểu một lần gọi API thất bại. Danh sách rỗng KHÔNG phải lỗi:
 * request thành công với `items: []` thì màn hình tự hiện trạng thái rỗng.
 */
export type FailureKind =
  | 'offline' // không tới được server: mất mạng, DNS, server tắt
  | 'timeout' // server không trả lời kịp
  | 'server' // 5xx
  | 'auth' // 401/403: cần đăng nhập lại hoặc sai vai trò
  | 'request' // 4xx khác: dữ liệu gửi đi sai, hết món, đổi trạng thái...
  | 'contract' // trả về 2xx nhưng không đúng schema trong docs/api/openapi.yaml
  | 'config' // thiếu EXPO_PUBLIC_API_URL
  | 'canceled'
  | 'unknown';

export type ApiFailure = {
  kind: FailureKind;
  status?: number;
  /** Trường `code` trong body lỗi theo schema Error của contract. */
  code?: string;
};

export class MissingApiUrlError extends Error {
  constructor() {
    super('Thiếu EXPO_PUBLIC_API_URL');
  }
}

const errorBody = z.object({ code: z.string().min(1), message: z.string() });
const TIMEOUT_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT']);

export function classifyError(error: unknown): ApiFailure {
  if (error instanceof MissingApiUrlError) return { kind: 'config' };
  if (error instanceof ZodError) return { kind: 'contract' };
  if (isCancel(error)) return { kind: 'canceled' };
  if (!isAxiosError(error)) return { kind: 'unknown' };
  if (error.code === 'ERR_CANCELED') return { kind: 'canceled' };
  if (TIMEOUT_CODES.has(error.code ?? '')) return { kind: 'timeout' };
  const { response } = error;
  if (!response) return { kind: 'offline' };
  const status = response.status;
  const body = errorBody.safeParse(response.data);
  const code = body.success ? body.data.code : undefined;
  if (status === 401 || status === 403) return { kind: 'auth', status, code };
  if (status >= 500) return { kind: 'server', status, code };
  return { kind: 'request', status, code };
}

/** Lỗi tạm thời, thử lại có thể thành công. Chỉ áp dụng cho thao tác đọc. */
export function isTransient(failure: ApiFailure) {
  return failure.kind === 'offline' || failure.kind === 'timeout' || failure.kind === 'server';
}

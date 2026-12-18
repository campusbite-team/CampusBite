import { classifyError, isTransient } from './errors';

/** Thao tác đọc thử lại tối đa 2 lần khi lỗi tạm thời. Thao tác ghi không dùng hàm này. */
export function retryRead(failureCount: number, error: unknown) {
  return failureCount < 2 && isTransient(classifyError(error));
}

import { isAxiosError, isCancel } from 'axios';

export function retryRead(failureCount: number, error: unknown) {
  if (failureCount >= 2 || !isAxiosError(error) || isCancel(error)) return false;
  return error.response
    ? error.response.status >= 500
    : ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code ?? '');
}

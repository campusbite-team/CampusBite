import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import { api, requireApiUrl } from '../../shared/api/client';
import { measurement } from '../../shared/analytics/runtime';

// #26 creates this once on entering checkout, before the user decides whether to submit.
// Keep the same handle for retries. Authentication and Idempotency-Key belong to the caller.
export function beginCheckout(resume?: string, client: AxiosInstance = api, tracker = measurement) {
  const attempt = tracker.checkout(resume);
  return {
    reference: attempt.reference,
    async submit<T = unknown>(body: unknown, config?: AxiosRequestConfig) {
      if (client === api) requireApiUrl();
      const response = await client.post<T>('/orders', body, config);
      attempt.confirm(response.status, response.data);
      return response;
    },
  };
}

import { isAxiosError, type AxiosInstance } from 'axios';
import { z } from 'zod';
import { classifyError, type FailureKind } from '../api/errors';

export type Build = { traffic: 'test' | 'production'; build_version: string };
export type Metric = Build &
  (
    | { name: 'checkout_started' | 'order_created'; attempt_id: string }
    | { name: 'api_call'; endpoint: ReturnType<typeof endpoint>; outcome: 'ok' | FailureKind }
  );
export type Sink = (event: Metric) => void | Promise<void>;

// Never interpolate a path segment, method, request parameter or error text into an event.
export function endpoint(url = '') {
  const path = url
    .split(/[?#]/, 1)[0]
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\/?(?:api\/v1\/)?/, '');
  const parts = path.split('/');
  switch (parts[0]) {
    case 'auth':
    case 'me':
      return 'account';
    case 'restaurants':
    case 'pickup-points':
      return 'discovery';
    case 'devices':
    case 'notifications':
      return 'notifications';
    case 'orders':
      if (parts[2] === 'payment') return 'payment';
      return !parts[1] || parts[1] === 'preview' ? 'orders' : 'order_detail';
    case 'shops':
      if (parts[2] === 'orders') return parts[4] === 'payment' ? 'payment' : 'shop_orders';
      return 'shop';
    default:
      return 'other';
  }
}

const confirmation = z.object({
  id: z.string().trim().min(1),
  createdAt: z.iso.datetime({ offset: true }),
  status: z.enum([
    'PENDING',
    'PREPARING',
    'DELIVERING',
    'ARRIVED',
    'COMPLETED',
    'REJECTED',
    'CANCELLED',
  ]),
});
type Output = (event: Metric) => void;
export function metrics(build: Build, send: Sink, randomId: () => string) {
  const output: Output = (event) => {
    try {
      void Promise.resolve(send(event)).catch(() => {});
    } catch {
      // Analytics must never interrupt checkout, error classification or retries.
    }
  };
  const call = (url: string | undefined, outcome: 'ok' | FailureKind) => {
    output({ ...build, name: 'api_call', endpoint: endpoint(url), outcome });
  };
  function observe(client: AxiosInstance) {
    // A request retried by an earlier interceptor (shared/api/auth.ts after a token refresh) passes
    // its final response or error through this handler twice: once for the retry, once for the
    // original call. Count each object once, so a refreshed request is one call with its outcome.
    const seen = new WeakSet<object>();
    const first = (value: object) => !seen.has(value) && !!seen.add(value);
    const handler = client.interceptors.response.use(
      (response) => {
        if (!first(response)) return response;
        const status = response.status;
        call(
          response.config.url,
          status >= 500
            ? 'server'
            : status === 401 || status === 403
              ? 'auth'
              : status >= 400
                ? 'request'
                : 'ok',
        );
        return response;
      },
      (error: unknown) => {
        if (isAxiosError(error) && error.config && first(error))
          call(error.config.url, classifyError(error).kind);
        return Promise.reject(error);
      },
    );
    return () => client.interceptors.response.eject(handler);
  }

  // A second screen may restore the same pending attempt before the first one unmounts.
  // Reports also use distinct attempts to cover restarts outside this bounded cache.
  const completed = new Set<string>();
  // One handle per checkout, reused on response loss or price reconfirmation.
  // Resume only with the anonymous reference saved by the caller, never an order or HTTP key.
  function checkout(resume?: string) {
    let id: string | undefined;
    try {
      const candidate = resume ?? randomId();
      if (/^cb_[0-9a-f]{32}$/.test(candidate)) id = candidate;
    } catch {
      // Missing secure randomness disables these two events, not the order itself.
    }
    if (id && !resume) output({ ...build, name: 'checkout_started', attempt_id: id });
    let recorded = false;
    return {
      reference: id,
      confirm(status: number, body: unknown) {
        if (
          !id ||
          recorded ||
          completed.has(id) ||
          status !== 201 ||
          !confirmation.safeParse(body).success
        )
          return;
        completed.add(id);
        if (completed.size > 256) completed.delete(completed.values().next().value!);
        recorded = true;
        output({ ...build, name: 'order_created', attempt_id: id });
      },
    };
  }
  return { observe, checkout };
}

export function anonymousId(uuid: string) {
  return 'cb_' + uuid.replaceAll('-', '').toLowerCase();
}

import type { FetchStatus } from '@tanstack/react-query';
import { classifyError, type ApiFailure } from './errors';

type QueryLike<T> = { data: T | undefined; error: unknown; fetchStatus: FetchStatus };

export type ScreenState<T> =
  { kind: 'ready'; data: T } | { kind: 'loading' } | { kind: 'failure'; failure: ApiFailure };

/**
 * Có dữ liệu thì luôn hiện dữ liệu (kể cả khi đang lỗi lần tải lại) để mất mạng không xoá màn hình.
 * Query bị TanStack tạm dừng vì mất mạng được coi là 'offline', không quay vòng tải mãi.
 */
export function screenState<T>(query: QueryLike<T>): ScreenState<T> {
  if (query.data !== undefined) return { kind: 'ready', data: query.data };
  if (query.fetchStatus === 'paused') return { kind: 'failure', failure: { kind: 'offline' } };
  if (query.error) return { kind: 'failure', failure: classifyError(query.error) };
  return { kind: 'loading' };
}

import { QueryClient } from '@tanstack/vue-query';
import { FIRST_SERVER_ERROR_STATUS, MAX_QUERY_RETRY } from '@/constants';
import { isAppError, type AppError, type AppErrorSource } from '@/service/error';

/** Which failures are worth trying again: the network, or a server error. A wrong file stays wrong. */
const RETRYABLE: Record<AppErrorSource, (error: AppError) => boolean> = {
  network: () => true,
  http: error => error.status !== undefined && error.status >= FIRST_SERVER_ERROR_STATUS,
  contract: () => false,
  input: () => false,
  unknown: () => false
};

/**
 * TanStack Query asks `retry(failureCount, error)` with failureCount 0 after the first failure, so
 * `failureCount < MAX_QUERY_RETRY` allows that many retries.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_QUERY_RETRY && isAppError(error) && RETRYABLE[error.source](error);
}

/**
 * A QueryClient with the page's rules; tests make their own with the same rules.
 * - The exported files do not change within a deployment: read once, never refetched.
 * - Mutations are never retried: each live request counts against the invitation's quota.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: Infinity,
        retry: shouldRetryQuery,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false
      },
      mutations: {
        retry: false
      }
    }
  });
}

export const queryClient = createQueryClient();

import axios, { type Method } from 'axios';
import { normalizeHttpError } from '@/service/error';

export interface RequestConfig<TData = unknown> {
  url: string;
  method: Method;
  data?: TData;
  signal?: AbortSignal;
}

/**
 * The page's one transport, same origin as the page.
 *
 * - It only sends and normalises rejected requests into AppError; it keeps no state and touches no
 *   router or view.
 * - It creates no AbortController: callers pass TanStack Query's `signal` through.
 * - A 2xx body is checked against its schema by the API function, not here.
 */
const http = axios.create({ adapter: 'fetch' });

http.interceptors.response.use(
  response => response,
  (error: unknown) => Promise.reject(normalizeHttpError(error))
);

export async function request<TResponse, TData = unknown>(config: RequestConfig<TData>): Promise<TResponse> {
  const response = await http.request<TResponse>(config);
  return response.data;
}

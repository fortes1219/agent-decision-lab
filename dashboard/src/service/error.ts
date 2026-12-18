import axios from 'axios';
import type { ZodType } from 'zod';

/** Where an error came from: an HTTP status, the network, the contract check, the input check, or unknown. */
export type AppErrorSource = 'http' | 'network' | 'contract' | 'input' | 'unknown';

/**
 * The page's one error type. `message` and `raw` are for debugging only and are never drawn: a
 * contract error's raw issues could hold a file's content.
 */
export interface AppError {
  source: AppErrorSource;
  message: string;
  status?: number;
  raw?: unknown;
}

/** Narrows an unknown thrown value to an AppError. */
export function isAppError(value: unknown): value is AppError {
  return typeof value === 'object' && value !== null && 'source' in value && 'message' in value;
}

/**
 * Turns a rejected request into an AppError: a status, or no response at all.
 *
 * A cancellation is rethrown as it is: it is not an error to show or retry.
 */
export function normalizeHttpError(error: unknown): AppError {
  if (axios.isCancel(error)) {
    throw error;
  }
  if (!axios.isAxiosError(error)) {
    return { source: 'unknown', message: 'unknown error', raw: error };
  }
  const status = error.response?.status;
  return status === undefined
    ? { source: 'network', message: error.message, raw: error }
    : { source: 'http', message: `status ${status}`, status, raw: error };
}

/**
 * Checks a body against its schema. A mismatch means the exporter and the page disagree, and the
 * data is never returned.
 */
export function parseContract<T>(schema: ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw { source: 'contract', message: 'response did not match contract', raw: result.error } satisfies AppError;
  }
  return result.data;
}

/** Checks what the page is about to ask for, so a request outside the contract is never sent. */
export function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw { source: 'input', message: 'the request is not valid', raw: result.error } satisfies AppError;
  }
  return result.data;
}

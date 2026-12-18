import { describe, expect, it } from 'vitest';
import { shouldRetryQuery } from '@/queries/query-client';
import type { AppError } from '@/service/error';

const network: AppError = { source: 'network', message: 'offline' };
const serverError: AppError = { source: 'http', message: 'status 503', status: 503 };
const notFound: AppError = { source: 'http', message: 'status 404', status: 404 };
const contractError: AppError = { source: 'contract', message: 'response did not match contract' };

describe('which failed reads are retried', () => {
  it('retries a network error or a server error twice, then stops', () => {
    expect([0, 1, 2].map(count => shouldRetryQuery(count, network))).toEqual([true, true, false]);
    expect([0, 1, 2].map(count => shouldRetryQuery(count, serverError))).toEqual([true, true, false]);
  });

  it('never retries a missing file, a file outside the contract or a non-AppError', () => {
    expect(shouldRetryQuery(0, notFound)).toBe(false);
    expect(shouldRetryQuery(0, contractError)).toBe(false);
    expect(shouldRetryQuery(0, new Error('boom'))).toBe(false);
  });
});

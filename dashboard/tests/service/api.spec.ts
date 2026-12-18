import { describe, expect, it, vi } from 'vitest';
import { getCaseDetail, getManifest } from '@/service/api/data';
import { request } from '@/service/request';
import { readFixture } from '../helpers/fixtures';

vi.mock('@/service/request', () => ({ request: vi.fn() }));

const requestMock = vi.mocked(request);
const manifest = readFixture('a', 'manifest.json');

describe('reading an exported file', () => {
  it('returns the file when it matches its schema', async () => {
    requestMock.mockResolvedValue(manifest);
    await expect(getManifest()).resolves.toEqual(manifest);
    expect(requestMock).toHaveBeenCalledWith(expect.objectContaining({ url: '/data/manifest.json', method: 'GET' }));
  });

  it.each([
    ['an extra field', { ...manifest, extra: true }],
    ['a missing field', { ...manifest, exporter_commit: undefined }],
    ['a field of the wrong type', { ...manifest, uncommitted_changes: 'no' }],
    ['another schema version', { ...manifest, schema_version: manifest.schema_version + 1 }]
  ])('refuses %s as a contract error', async (_, body) => {
    requestMock.mockResolvedValue(body);
    await expect(getManifest()).rejects.toMatchObject({ source: 'contract' });
  });

  it('fills the case route with the split and item', async () => {
    requestMock.mockResolvedValue({});
    await getCaseDetail({ split: 'test', item: 'te-0001' }).catch(() => undefined);
    expect(requestMock).toHaveBeenCalledWith(expect.objectContaining({ url: '/data/cases/test/te-0001.json' }));
  });

  it('never requests an item id outside the contract', async () => {
    await expect(getCaseDetail({ split: 'test', item: '../manifest' })).rejects.toMatchObject({ source: 'input' });
    expect(requestMock).not.toHaveBeenCalled();
  });
});

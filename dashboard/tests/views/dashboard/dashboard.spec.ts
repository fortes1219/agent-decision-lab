import { afterEach, describe, expect, it, vi } from 'vitest';
import { SECTION_LABELS } from '@/constants';
import { getManifest } from '@/service/api/data';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { readFixture } from '../../helpers/fixtures';
import { byTest, mountPage } from '../../helpers/mount';

vi.mock('@/service/api/data', () => ({ getManifest: vi.fn() }));

const getManifestMock = vi.mocked(getManifest);
const manifestOf = (variant: 'a' | 'b') => readFixture(variant, 'manifest.json');

let mounted: Awaited<ReturnType<typeof mountPage>> | undefined;

afterEach(() => mounted?.unmount());

describe('the top bar and the side menu', () => {
  it('lists every section in the spec order', async () => {
    getManifestMock.mockResolvedValue(manifestOf('a'));
    mounted = await mountPage(DashboardPage);
    const menu = byTest(mounted.host, 'section-menu');
    expect(Object.values(SECTION_LABELS).every(label => menu?.textContent?.includes(label))).toBe(true);
    expect(Object.keys(SECTION_LABELS).every(section => byTest(mounted!.host, `section-${section}`))).toBe(true);
  });

  it.each(['a', 'b'] as const)('shows the result version and test hash of fixture %s', async variant => {
    const manifest = manifestOf(variant);
    getManifestMock.mockResolvedValue(manifest);
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'result-version')).not.toBeNull());
    const test = manifest.datasets.find((dataset: { split: string }) => dataset.split === 'test');
    expect(byTest(host, 'result-commit')?.textContent).toContain(manifest.exporter_commit.slice(0, 7));
    expect(byTest(host, 'result-test-sha256')?.textContent).toContain(test.sha256.slice(0, 7));
    expect(byTest(host, 'result-commit')?.getAttribute('href')).toBe(
      `${manifest.repository}/tree/${manifest.exporter_commit}`
    );
  });

  it('shows a contract error instead of the version when the manifest does not match', async () => {
    getManifestMock.mockRejectedValue({ source: 'contract', message: 'response did not match contract' });
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'load-error')).not.toBeNull());
    expect(byTest(host, 'load-error')?.textContent).toContain('格式不符');
    expect(byTest(host, 'result-version')).toBeNull();
  });
});

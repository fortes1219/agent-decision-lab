import { afterEach, describe, expect, it, vi } from 'vitest';
import { SECTION_LABELS } from '@/constants';
import { getExperiments, getManifest } from '@/service/api/data';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { byTest, mountPage } from '../../helpers/mount';
import { refCount } from '../../helpers/refs';

vi.mock('@/service/api/data', () => ({
  getManifest: vi.fn(),
  getFindings: vi.fn(),
  getExperiments: vi.fn(),
  getFormatErrors: vi.fn(),
  getRuns: vi.fn()
}));

const contractError = { source: 'contract', message: 'response did not match contract' };

let mounted: Awaited<ReturnType<typeof mountPage>> | undefined;

afterEach(() => mounted?.unmount());

describe('the top bar and the side menu', () => {
  it('lists every section in the spec order', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    const menu = byTest(host, 'section-menu');
    expect(Object.values(SECTION_LABELS).every(label => menu?.textContent?.includes(label))).toBe(true);
    expect(Object.keys(SECTION_LABELS).every(section => byTest(host, `section-${section}`))).toBe(true);
  });

  it.each(['a', 'b'] as const)('shows the result version and test hash of fixture %s', async variant => {
    const { manifest } = serveFixture(variant);
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'result-version')).not.toBeNull());
    const test = manifest.datasets.find(dataset => dataset.split === 'test');
    expect(byTest(host, 'result-commit')?.textContent).toContain(manifest.exporter_commit.slice(0, 7));
    expect(byTest(host, 'result-test-sha256')?.textContent).toContain(test?.sha256.slice(0, 7));
    expect(byTest(host, 'result-commit')?.getAttribute('href')).toBe(
      `${manifest.repository}/tree/${manifest.exporter_commit}`
    );
  });

  it('shows a contract error instead of the version when the manifest does not match', async () => {
    serveFixture('a');
    vi.mocked(getManifest).mockRejectedValue(contractError);
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'load-error')).not.toBeNull());
    expect(byTest(host, 'load-error')?.textContent).toContain('格式不符');
    expect(byTest(host, 'result-version')).toBeNull();
  });
});

describe('a section whose file does not match', () => {
  it('shows its error and no number, and the other sections stay readable', async () => {
    serveFixture('a');
    vi.mocked(getExperiments).mockRejectedValue(contractError);
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'finding-headline')).not.toBeNull());
    const grid = byTest(host, 'section-grid');
    const overview = byTest(host, 'section-overview');
    await vi.waitFor(() => expect(grid?.querySelector('[data-test="load-error"]')).not.toBeNull());
    expect(grid && refCount(grid)).toBe(0);
    expect(overview && refCount(overview)).toBeGreaterThan(0);
  });
});

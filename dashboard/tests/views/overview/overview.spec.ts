import { afterEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { documentsOf, fixtureData } from '../../helpers/fixtures';
import { byTest, mountPage } from '../../helpers/mount';
import { refCount, wrongRefs } from '../../helpers/refs';

vi.mock('@/service/api/data', () => ({
  getManifest: vi.fn(),
  getFindings: vi.fn(),
  getExperiments: vi.fn(),
  getFormatErrors: vi.fn(),
  getRuns: vi.fn()
}));

let mounted: Awaited<ReturnType<typeof mountPage>> | undefined;
afterEach(() => mounted?.unmount());

async function overviewOf(variant: 'a' | 'b') {
  const data = serveFixture(variant);
  mounted = await mountPage(DashboardPage);
  const host = mounted.host;
  await vi.waitFor(() => expect(byTest(host, 'finding-headline')).not.toBeNull());
  const section = byTest(host, 'section-overview');
  if (!section) {
    throw new Error('no overview section');
  }
  return { data, host, section, router: mounted.router };
}

describe('the summary', () => {
  it.each(['a', 'b'] as const)('shows every number of fixture %s from its own files', async variant => {
    const { data, section } = await overviewOf(variant);
    expect(refCount(section)).toBeGreaterThan(0);
    expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    const other = variant === 'a' ? 'b' : 'a';
    expect(wrongRefs(section, documentsOf(other, fixtureData(other)))).not.toEqual([]);
  });

  it.each([
    ['a', '25.00%', '86.11%'],
    ['b', '25.00%', '72.22%']
  ] as const)('writes the headline rates of fixture %s', async (variant, before, after) => {
    const { host } = await overviewOf(variant);
    const headline = byTest(host, 'finding-headline')?.textContent ?? '';
    expect(headline).toContain(before);
    expect(headline).toContain(after);
  });

  it('shows the research question first', async () => {
    const { section } = await overviewOf('a');
    expect(section.querySelector('[data-test="research-question"]')?.textContent).toContain('LoRA');
  });

  it.each([
    ['headline', 'grid', true],
    ['followup-improves', 'ablation', true],
    ['still-missing-risk', 'cases', false],
    ['q4-for-cpu', 'resources', false]
  ] as const)('offers the evidence of %s in %s: %s', async (id, target, offered) => {
    const { data, section } = await overviewOf('a');
    expect(data.findings.findings.find(finding => finding.id === id)?.evidence?.section).toBe(target);
    expect(byTest(section, `finding-${id}`)).not.toBeNull();
    expect(Boolean(byTest(section, `evidence-${id}`))).toBe(offered);
  });

  it("opens a finding's evidence with its comparison, metric and split in the address", async () => {
    const { host, router } = await overviewOf('a');
    byTest(host, 'evidence-headline')?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({
        cmp: 'e1-B..e1-D',
        metric: 'tool_call_set_exact_match',
        split: 'test'
      })
    );
  });
});

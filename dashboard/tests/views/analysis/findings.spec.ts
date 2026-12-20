import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FindingsSchema } from '@/service/schema/findings';
import { STATED_ELSEWHERE } from '@/views/analysis/constants';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { DASHBOARD, documentsOf, fixtureData } from '../../helpers/fixtures';
import { byTest, mountPage } from '../../helpers/mount';
import { wrongRefs } from '../../helpers/refs';

vi.mock('@/service/api/data', () => ({
  getManifest: vi.fn(),
  getFindings: vi.fn(),
  getExperiments: vi.fn(),
  getFormatErrors: vi.fn(),
  getRuns: vi.fn(),
  getCaseIndex: vi.fn(),
  getConfusion: vi.fn(),
  getTraining: vi.fn(),
  getResources: vi.fn(),
  getTrace: vi.fn(),
  getCaseDetail: vi.fn(),
  getGuide: vi.fn(),
  getTrainingExamples: vi.fn()
}));

let mounted: Awaited<ReturnType<typeof mountPage>> | undefined;
afterEach(() => mounted?.unmount());

/** Mounts the analysis screen on fixture a and waits until its findings are read. */
async function findingsOf() {
  const data = serveFixture('a');
  mounted = await mountPage(DashboardPage, '/#analysis');
  const { host, router } = mounted;
  await vi.waitFor(() => expect(host.querySelector('[data-test="findings"] [data-test^="finding-"]')).not.toBeNull());
  const panel = byTest(host, 'findings');
  if (!panel) {
    throw new Error('no findings');
  }
  return { data, host, router, panel };
}

describe('the findings on the analysis screen', () => {
  const exported = FindingsSchema.parse(
    JSON.parse(readFileSync(resolve(DASHBOARD, 'public/data/findings.json'), 'utf8'))
  );

  it.each(STATED_ELSEWHERE)('finds %s in the export and both fixtures, so it is not shown twice', id => {
    const files = [exported, fixtureData('a').findings, fixtureData('b').findings];
    expect(files.map(file => file.findings.some(finding => finding.id === id))).toEqual([true, true, true]);
  });

  it('comes before the charts and says each finding once, leaving out the headline and what other screens state', async () => {
    const { data, host, panel } = await findingsOf();
    const screen = byTest(host, 'screen-analysis');
    expect(screen?.querySelector('[data-test="findings"], section')).toBe(panel);
    const said = [...panel.querySelectorAll('[data-test^="finding-"], [data-test^="limitation-"]')].map(node =>
      String(node.getAttribute('data-test')).replace(/^(finding|limitation)-/, '')
    );
    expect(said).not.toContain(data.findings.findings.find(finding => finding.kind === 'headline')?.id);
    expect(STATED_ELSEWHERE.filter(id => said.includes(id))).toEqual([]);
    expect(new Set(said).size).toBe(said.length);
    expect(wrongRefs(panel, documentsOf('a', data))).toEqual([]);
  });

  it('marks the follow-up risk as another experiment, not the main comparison', async () => {
    const { data, panel } = await findingsOf();
    const main = data.experiments.comparisons.find(comparison => comparison.id === data.caseIndex.showcase.comparison);
    const note = byTest(panel, 'other-experiment');
    expect(note?.textContent).toContain(`${main?.baseline} → ${main?.candidate}`);
    expect(note?.querySelectorAll('[data-ref]').length).toBeGreaterThan(1);
  });

  it.each([
    ['followup-improves', 'ablation', true],
    ['still-missing-risk', 'cases', true],
    ['q4-for-cpu', 'resources', true]
  ] as const)('offers the evidence of %s in %s: %s', async (id, target, offered) => {
    const { data, panel } = await findingsOf();
    expect(data.findings.findings.find(finding => finding.id === id)?.evidence?.section).toBe(target);
    expect(byTest(panel, `finding-${id}`)).not.toBeNull();
    expect(Boolean(byTest(panel, `evidence-${id}`))).toBe(offered);
  });

  it("opens a finding's evidence with its comparison, metric and split in the address", async () => {
    const { panel, router } = await findingsOf();
    byTest(panel, 'evidence-followup-improves')?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({
        cmp: 'followup-old..followup-new',
        metric: 'tool_call_set_exact_match',
        split: 'test_followup'
      })
    );
  });
});

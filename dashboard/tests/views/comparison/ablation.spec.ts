import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIFF_TEXT } from '@/views/comparison/constants';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { documentsOf, firstCaseOf, fixtureData, type FixtureData, type Variant } from '../../helpers/fixtures';
import { byTest, mountPage } from '../../helpers/mount';
import { refCount, wrongRefs } from '../../helpers/refs';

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

/** Mounts the page on the analysis screen and waits for the ablation table; the diff panel shows its table. */
async function ablationOf(variant: Variant, edit?: (data: FixtureData) => void) {
  const data = serveFixture(variant, edit);
  mounted = await mountPage(DashboardPage, '/#analysis');
  const { host, router } = mounted;
  await vi.waitFor(() => expect(byTest(host, 'ablation-details')).not.toBeNull());
  const section = byTest(host, 'section-ablation');
  if (!section) {
    throw new Error('no ablation section');
  }
  const tableTab = section.querySelectorAll<HTMLElement>('[data-test="diff-mode"] [role="tab"]')[1];
  tableTab?.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  await vi.waitFor(() => expect(section.querySelector('[data-test="diff-table"]')).not.toBeNull());
  return { data, section, router };
}

describe('the ablation table', () => {
  it.each(['a', 'b'] as const)('shows every number of fixture %s from its own files', async variant => {
    const { data, section } = await ablationOf(variant);
    expect(refCount(section)).toBeGreaterThan(0);
    expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    const other = variant === 'a' ? 'b' : 'a';
    expect(wrongRefs(section, documentsOf(other, fixtureData(other)))).not.toEqual([]);
  });

  it('lists one row per ablation with its test set and item count', async () => {
    const { data, section } = await ablationOf('a');
    const rows = section.querySelectorAll('[data-test="diff-table"] tbody tr');
    expect(rows).toHaveLength(data.experiments.ablations.length);
    expect(section.querySelector('[data-test="diff-table"]')?.textContent).toContain('補充問答');
    const details = data.experiments.ablations.map(a =>
      section.querySelector(`[data-test="ablation-${a.comparison}"]`)
    );
    expect(details.every(Boolean)).toBe(true);
  });

  it('marks a comparison that changed several settings at once', async () => {
    const { section } = await ablationOf('a', data => {
      const retrain = data.experiments.ablations.find(a => a.comparison === 'followup-old..followup-new');
      retrain?.changes.push(
        { field: 'config.training.batch_size', baseline: 4, candidate: 2 },
        { field: 'config.training.grad_accum', baseline: 2, candidate: 4 }
      );
    });
    expect(section.querySelector('[data-test="ablation-details"]')?.textContent).toContain('多項條件同時改變');
  });

  it('lists the experiments not run instead of drawing empty charts', async () => {
    const { data, section } = await ablationOf('a');
    const notRun = section.querySelector('[data-test="not-run"]')?.textContent ?? '';
    expect(data.experiments.not_run.every(name => notRun.includes(name))).toBe(true);
  });

  it('opens an ablation in the cases section with its pair of runs and split, on an item of that comparison', async () => {
    const { data, section, router } = await ablationOf('a');
    const button = section.querySelector<HTMLElement>('[data-test="open-cases-followup-old..followup-new"]');
    expect(button?.textContent).toContain(DIFF_TEXT.open);
    button?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({
        metric: 'tool_call_set_exact_match',
        cmp: 'followup-old..followup-new',
        split: 'test_followup'
      })
    );
    expect(router.currentRoute.value.hash).toBe('#cases');
    const first = firstCaseOf(data, 'followup-old..followup-new', data.caseIndex.defaults.seed);
    const cases = section.ownerDocument.querySelector<HTMLElement>('[data-test="section-cases"]');
    await vi.waitFor(() =>
      expect(cases?.querySelector('[data-test="scoring-item"]')?.textContent).toBe(first?.item_id)
    );
  });
});

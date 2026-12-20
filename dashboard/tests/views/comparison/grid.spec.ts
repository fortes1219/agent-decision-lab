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
  getCaseDetail: vi.fn(),
  getGuide: vi.fn(),
  getTrainingExamples: vi.fn()
}));

let mounted: Awaited<ReturnType<typeof mountPage>> | undefined;
afterEach(() => mounted?.unmount());

/** Mounts the page on a fixture at an address on the results screen and waits for the grid. */
async function mountGrid(variant: Variant, path = '/', edit?: (data: FixtureData) => void) {
  const data = serveFixture(variant, edit);
  mounted = await mountPage(DashboardPage, `${path}#results`);
  const { host, router } = mounted;
  await vi.waitFor(() => expect(byTest(host, 'grid-table')).not.toBeNull());
  const section = byTest(host, 'section-grid');
  if (!section) {
    throw new Error('no grid section');
  }
  return { data, host, section, router };
}

/** The grid with the diff panel switched to its table. */
async function gridOf(variant: Variant, path = '/', edit?: (data: FixtureData) => void) {
  const mountedGrid = await mountGrid(variant, path, edit);
  const { section } = mountedGrid;
  const tableTab = section.querySelectorAll<HTMLElement>('[data-test="diff-mode"] [role="tab"]')[1];
  tableTab?.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  await vi.waitFor(() => expect(section.querySelector('[data-test="diff-table"]')).not.toBeNull());
  return mountedGrid;
}

/** The comparison's value for a metric, to edit in a test. */
const metricOf = (data: FixtureData, comparison: string, metric: string) => {
  const found = data.experiments.comparisons
    .find(candidate => candidate.id === comparison)
    ?.metrics.find(candidate => candidate.metric === metric);
  if (!found) {
    throw new Error(`no ${metric} for ${comparison}`);
  }
  return found;
};

const cellOf = (data: FixtureData, cell: string) => {
  const found = data.experiments.experiments.find(e => e.id === 'e1')?.cells.find(candidate => candidate.id === cell);
  if (!found) {
    throw new Error(`no cell ${cell}`);
  }
  return found;
};

describe('the 2×2 grid and its differences', () => {
  it.each([
    ['a', '/'],
    ['b', '/'],
    ['a', '/?metric=macro_f1'],
    ['b', '/?metric=macro_f1']
  ] as const)('shows every number of fixture %s at %s from its own files', async (variant, path) => {
    const { data, section } = await gridOf(variant, path);
    expect(refCount(section)).toBeGreaterThan(0);
    expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    const other = variant === 'a' ? 'b' : 'a';
    expect(wrongRefs(section, documentsOf(other, fixtureData(other)))).not.toEqual([]);
  });

  it('lists precision, recall and support per action only for macro F1', async () => {
    const { data, section } = await gridOf('a', '/?metric=macro_f1');
    const cells = data.experiments.experiments.find(e => e.id === 'e1')?.cells ?? [];
    const rows = section.querySelectorAll('[data-test="per-class"] tbody tr');
    expect(rows).toHaveLength(cells.reduce((total, cell) => total + cell.per_class.length, 0));
    mounted?.unmount();
    const other = await gridOf('a', '/?metric=action_accuracy');
    expect(other.section.querySelector('[data-test="per-class"]')).toBeNull();
  });

  it('draws one point per comparison with a difference and both ends of its interval', async () => {
    const { data, section } = await mountGrid('a');
    const points = () => [...section.querySelectorAll('[data-test="diff-chart"] circle')];
    await vi.waitFor(() => expect(points()).toHaveLength(data.experiments.grid.comparisons.length));
    expect(
      data.experiments.grid.comparisons.every(id => points().some(p => p.getAttribute('data-ts-key')?.endsWith(id)))
    ).toBe(true);
    mounted?.unmount();
    const missing = await mountGrid('a', '/', edited => {
      metricOf(edited, 'e1-A..e1-C', 'tool_call_set_exact_match').low = { missing: 'not_applicable' };
    });
    const drawn = () => [...missing.section.querySelectorAll('[data-test="diff-chart"] circle')];
    await vi.waitFor(() => expect(drawn()).toHaveLength(data.experiments.grid.comparisons.length - 1));
    expect(drawn().some(p => p.getAttribute('data-ts-key')?.endsWith('e1-A..e1-C'))).toBe(false);
  });

  it('writes why a value is missing and does not keep the earlier one', async () => {
    const meanRef = 'experiments.json:experiments[id=e1]/cells[id=C]/metrics/tool_call_set_exact_match/mean';
    const before = cellOf(fixtureData('a'), 'C').metrics.tool_call_set_exact_match.mean;
    const { section } = await gridOf('a', '/', data => {
      cellOf(data, 'C').metrics.tool_call_set_exact_match.mean = { missing: 'not_recorded' };
    });
    const mean = section.querySelector(`[data-ref="${meanRef}"]`)?.textContent;
    expect(typeof before).toBe('number');
    expect(mean).toBe('未記錄');
  });

  it('keeps the metric in the address, and the back button brings the earlier one back', async () => {
    const { section, router } = await gridOf('a');
    const meanRef = () => section.querySelector('[data-test="grid-cell-B"] [data-ref]')?.getAttribute('data-ref');
    expect(meanRef()).toContain('/tool_call_set_exact_match/');
    await router.push({ query: { metric: 'macro_f1' }, hash: '#results' });
    await vi.waitFor(() => expect(meanRef()).toContain('/macro_f1/'));
    router.back();
    await vi.waitFor(() => expect(meanRef()).toContain('/tool_call_set_exact_match/'));
  });

  it('reads the false call rate as lower is better and shows the structure rate beside it', async () => {
    const { section } = await gridOf('a', '/?metric=false_tool_call_rate', data => {
      Object.assign(metricOf(data, 'e1-B..e1-D', 'false_tool_call_rate'), {
        observed_diff: -0.2,
        low: -0.3,
        high: -0.1,
        verdict: 'improved'
      });
    });
    expect(section.querySelector('[data-test="metric-direction"]')?.textContent).toContain('越低越好');
    const verdict = section.querySelector('[data-test="verdict-e1-B..e1-D"]');
    expect(verdict?.textContent).toContain('改善');
    expect(verdict?.className).toContain('text-blue');
    expect(section.querySelector('[data-test="grid-cell-B"]')?.textContent).toContain('結構合規率');
  });

  it('says an interval touching zero confirms nothing, with digits enough to show it is not zero', async () => {
    const { section } = await gridOf('a', '/', data => {
      Object.assign(metricOf(data, 'e1-B..e1-D', 'tool_call_set_exact_match'), {
        low: 0.0000001,
        high: 0.3,
        verdict: 'unconfirmed'
      });
      Object.assign(metricOf(data, 'e1-A..e1-C', 'tool_call_set_exact_match'), { low: 0, verdict: 'unconfirmed' });
    });
    const low = (id: string) =>
      section.querySelector(
        `[data-ref="experiments.json:comparisons[id=${id}]/metrics[metric=tool_call_set_exact_match]/low"]`
      );
    expect(section.querySelector('[data-test="verdict-e1-B..e1-D"]')?.textContent).toContain('目前資料無法確認差異');
    expect(low('e1-B..e1-D')?.textContent).toBe('+0.00001 pp');
    expect(low('e1-A..e1-C')?.textContent).toBe('0.00 pp');
  });

  it('opens a comparison in the cases section with its pair of runs, on an item of that comparison', async () => {
    const { data, host, section, router } = await gridOf('a');
    const button = section.querySelector<HTMLElement>('[data-test="open-cases-e1-A..e1-C"]');
    expect(button?.textContent).toContain(DIFF_TEXT.open);
    button?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({
        metric: 'tool_call_set_exact_match',
        cmp: 'e1-A..e1-C',
        split: 'test'
      })
    );
    expect(router.currentRoute.value.hash).toBe('#cases');
    const first = firstCaseOf(data, 'e1-A..e1-C', data.caseIndex.defaults.seed);
    await vi.waitFor(() => expect(byTest(host, 'scoring-item')?.textContent).toBe(first?.item_id));
  });
});

describe('a selection the files cannot show', () => {
  it('names a value that is not a metric and resets it without a history entry', async () => {
    const { host, router } = await gridOf('a', '/?metric=bogus&cmp=e1-A..e1-C');
    const problems = byTest(host, 'selection-problems');
    expect(problems?.textContent).toContain('「指標」不是有效的值');
    expect(host.querySelector('[data-test="grid-cell-B"] [data-ref]')?.getAttribute('data-ref')).toContain(
      '/tool_call_set_exact_match/'
    );
    const length = window.history.length;
    problems?.querySelector('button')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ cmp: 'e1-A..e1-C' }));
    expect(window.history.length).toBe(length);
    await vi.waitFor(() => expect(byTest(host, 'selection-problems')).toBeNull());
  });

  it('names a comparison read on the wrong split and drops only the split', async () => {
    const { host, router } = await gridOf('a', '/?cmp=e1-B..e1-D&split=test_followup');
    expect(byTest(host, 'selection-problems')?.textContent).toContain('比較組 e1-B..e1-D 用的是單輪測試');
    byTest(host, 'selection-problems')?.querySelector('button')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ cmp: 'e1-B..e1-D' }));
  });

  it('names a comparison the export does not have', async () => {
    const { host } = await gridOf('a', '/?cmp=nothing..here');
    expect(byTest(host, 'selection-problems')?.textContent).toContain('找不到比較組 nothing..here');
  });
});

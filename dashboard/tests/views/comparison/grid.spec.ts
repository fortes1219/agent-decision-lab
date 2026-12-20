import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONDITION_LABELS, DIFF_TEXT, RESULTS_TEXT } from '@/views/comparison/constants';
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

/** Opens the statistics and conditions under the grid. */
async function openDetails(section: HTMLElement) {
  section.querySelector<HTMLElement>('[data-test="result-details-toggle"]')?.click();
  await vi.waitFor(() => expect(section.querySelector('[data-test="result-details-content"]')).not.toBeNull());
}

/** The section's text outside the folded details, the part a reader sees without asking. */
function visibleText(section: HTMLElement) {
  const copy = section.cloneNode(true);
  if (!(copy instanceof HTMLElement)) {
    throw new Error('no copy');
  }
  copy.querySelector('[data-test="result-details"]')?.remove();
  return copy.textContent ?? '';
}

const textOf = (root: ParentNode, test: string) => root.querySelector(`[data-test="${test}"]`)?.textContent ?? '';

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
    await openDetails(section);
    const cells = data.experiments.experiments.find(e => e.id === 'e1')?.cells ?? [];
    const rows = section.querySelectorAll('[data-test="per-class"] tbody tr');
    expect(rows).toHaveLength(cells.reduce((total, cell) => total + cell.per_class.length, 0));
    mounted?.unmount();
    const other = await gridOf('a', '/?metric=action_accuracy');
    await openDetails(other.section);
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

describe('the whole results in plain words', () => {
  it.each(['a', 'b'] as const)(
    'shows fixture %s: the three numbers, each version and the 2×2 from the export',
    async variant => {
      const { data, section } = await gridOf(variant);
      const b = cellOf(data, 'B');
      const d = cellOf(data, 'D');
      expect(textOf(section, 'headline-baseline')).toContain(b.plain_label);
      expect(textOf(section, 'headline-average')).toContain(d.plain_label);
      const bars = [...section.querySelectorAll('[data-test^="version-bar-"]')];
      expect(bars).toHaveLength(data.guide.versions.length);
      data.guide.versions.forEach((version, index) => expect(bars[index]?.textContent).toContain(version.name));
      expect(section.querySelector('[data-test="grid-cell-B"]')?.getAttribute('data-selected')).toBe('true');
      expect(section.querySelector('[data-test="grid-cell-A"]')?.getAttribute('data-selected')).toBe('false');
      expect(textOf(section, 'valid-wrong-B')).toContain(String(b.counts[0]?.valid_not_exact));
      expect(visibleText(section)).not.toMatch(/LoRA|seed|e1-|config\.|env\./);
      expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    }
  );

  it('reads every count from the export, not from a rate: an edited copy shows its own counts', async () => {
    const { data, section } = await gridOf('a', '/', edited => {
      const total = 200;
      cellOf(edited, 'B').counts.forEach(count => Object.assign(count, { exact: 11, total, valid_not_exact: 77 }));
      cellOf(edited, 'D').counts.forEach((count, index) => Object.assign(count, { exact: 150 + index, total }));
      edited.experiments.experiments.forEach(experiment => Object.assign(experiment, { count: total }));
    });
    expect(textOf(section, 'headline-baseline')).toMatch(/11\D+200/);
    cellOf(data, 'D').counts.forEach((count, index) =>
      expect(textOf(section, `version-bar-${count.run}`)).toMatch(new RegExp(`${150 + index}\\D+200`))
    );
    expect(textOf(section, 'valid-wrong-B')).toContain('77');
    expect(textOf(section, 'versions-note')).toContain('200');
    expect(textOf(section, 'results-title')).toContain('200');
  });

  it('writes the average from the unrounded rates, not from the rounded ones shown', async () => {
    const runs = [0.80004, 0.80004, 0.80014];
    const { section } = await gridOf('a', '/', edited => {
      const d = cellOf(edited, 'D').metrics.tool_call_set_exact_match;
      d.runs.forEach((run, index) => Object.assign(run, { value: runs[index] }));
      d.mean = runs.reduce((total, value) => total + value, 0) / runs.length;
    });
    expect(textOf(section, 'headline-average')).toContain('80.01%');
    expect(textOf(section, 'headline-subtraction')).toContain('80.01%');
  });

  it('opens an item the versions answered differently and comes back to the button', async () => {
    const { data, host, section, router } = await gridOf('a');
    const button = () => section.querySelector<HTMLElement>('[data-test="to-differing"]');
    expect(button()?.textContent).toContain(RESULTS_TEXT.differing);
    button()?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    const item = data.caseIndex.items.find(candidate => candidate.item_id === router.currentRoute.value.query.item);
    const verdicts = item?.comparisons
      .filter(row => row.comparison === data.experiments.primary.comparison)
      .map(row => item.runs[row.candidate_run]?.exact);
    expect(new Set(verdicts).size).toBeGreaterThan(1);
    await vi.waitFor(() => expect(byTest(host, 'scoring-item')?.textContent).toBe(item?.item_id));
    byTest(host, 'back-to-overview')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#results'));
    await vi.waitFor(() => expect(document.activeElement).toBe(button()));
  });

  it('names the settings by plain words, never by their keys in the run files', async () => {
    const { section } = await gridOf('a');
    expect(textOf(section, 'conditions-summary')).toContain(CONDITION_LABELS['env.inference.constrained']);
    await openDetails(section);
    const listed = textOf(section, 'conditions-shared') + textOf(section, 'conditions-changed');
    expect(listed).toContain(CONDITION_LABELS['config.model.name']);
    expect(listed).not.toMatch(/config\.|env\.|generation_config/);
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

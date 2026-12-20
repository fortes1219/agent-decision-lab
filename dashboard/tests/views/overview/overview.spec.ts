import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCaseDetail, type CaseDetail, type RunDetail } from '@/service/api/data';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { EXACT_VERDICTS, FORMAT_FAILURES, reviewNoteOf } from '@/constants';
import { KIND_TITLES, MIXED_VERDICT, SCORE_LABELS, TUNED_TEXT } from '@/views/overview/constants';
import { serveFixture } from '../../helpers/api';
import { documentsOf, fixtureData, fixtureDetail, type FixtureData, type Variant } from '../../helpers/fixtures';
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

type Featured = FixtureData['caseIndex']['showcase']['featured'];

/**
 * Mounts the guide on a fixture, the case index's featured item replaced when one is given, and
 * waits until the base model's decision is read.
 */
async function guideOf(variant: Variant, featured?: Featured, edit: (data: FixtureData) => void = () => undefined) {
  const data = serveFixture(variant, copy => {
    Object.assign(copy.caseIndex.showcase.featured, featured ?? {});
    edit(copy);
  });
  mounted = await mountPage(DashboardPage);
  const { host, router } = mounted;
  await vi.waitFor(() =>
    expect(byTest(host, 'row-baseline')?.querySelector('[data-test="row-sentence"]')).toBeTruthy()
  );
  const section = byTest(host, 'section-overview');
  if (!section) {
    throw new Error('no guide');
  }
  return { data, host, router, section };
}

const textOf = (root: ParentNode, test: string) => byTest(root, test)?.textContent?.trim() ?? '';

/** The first format check a run failed, as the page names it. */
const failureOf = (run: RunDetail) =>
  [
    { failed: !run.json_syntax_ok, sentence: FORMAT_FAILURES.syntax.sentence },
    { failed: !run.schema_ok, sentence: FORMAT_FAILURES.schema.sentence }
  ].find(check => check.failed)?.sentence;

const answerOf = (run: RunDetail) =>
  failureOf(run) ?? JSON.stringify(run.normalized.map(call => JSON.stringify(call)).sort());

/** A value the fixture must hold. */
function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new Error(`the fixture has no ${what}`);
  }
  return value;
}

/** The featured item and its row at its seed. */
function featuredRowOf(data: FixtureData) {
  const { showcase } = data.caseIndex;
  const item = required(
    data.caseIndex.items.find(entry => entry.split === showcase.split && entry.item_id === showcase.featured.item_id),
    showcase.featured.item_id
  );
  const row = required(
    item.comparisons.find(entry => entry.comparison === showcase.comparison && entry.seed === showcase.featured.seed),
    `row for ${item.item_id}`
  );
  return { item, row };
}

/** The versions on the item: how many are right, whether they gave one answer and the badge that says so. */
function versionsOf(data: FixtureData, item: FixtureData['caseIndex']['items'][number], detail: CaseDetail) {
  const versions = data.guide.versions.map(version => ({
    exact: Boolean(item.runs[version.run]?.exact),
    run: required(detail.runs[version.run], version.run)
  }));
  const correct = versions.filter(version => version.exact).length;
  const shares = [
    { label: EXACT_VERDICTS.true.label, holds: correct === versions.length },
    { label: EXACT_VERDICTS.false.label, holds: correct === 0 },
    { label: MIXED_VERDICT.label, holds: true }
  ];
  return {
    correct,
    total: versions.length,
    same: new Set(versions.map(version => answerOf(version.run))).size === 1,
    label: shares.find(share => share.holds)?.label ?? ''
  };
}

/** What the fixture says about the featured item: the base model's run and verdict, and the versions'. */
function expectedOf(variant: Variant, data: FixtureData) {
  const { item, row } = featuredRowOf(data);
  const detail = fixtureDetail(variant, { split: item.split, item: item.item_id });
  return {
    item,
    row,
    detail,
    baseline: {
      exact: Boolean(item.runs[row.baseline_run]?.exact),
      run: required(detail.runs[row.baseline_run], row.baseline_run)
    },
    versions: versionsOf(data, item, detail)
  };
}
type Expected = ReturnType<typeof expectedOf>;

/** The words the base model's row must hold: the failure sentence, or the first call's company. */
const wordOf = (run: RunDetail) => failureOf(run) ?? run.normalized[0]?.company ?? '';

/** What the two rows must show for the featured item. */
const shouldShow = ({ row, baseline, versions }: Expected) => ({
  status: row.status,
  baseline: {
    score: expect.stringContaining(baseline.exact ? EXACT_VERDICTS.true.score : EXACT_VERDICTS.false.score),
    failure: Boolean(failureOf(baseline.run)),
    sentence: expect.stringContaining(wordOf(baseline.run)),
    question: baseline.exact ? SCORE_LABELS.right : SCORE_LABELS.wrong
  },
  tuned: {
    verdict: expect.stringContaining(versions.label),
    state: versions.same ? 'same' : 'different',
    text: versions.same ? TUNED_TEXT.same(versions.total) : TUNED_TEXT.different(versions.correct, versions.total),
    compare: !versions.same
  }
});

/** What the two rows show. */
function shownOf(host: HTMLElement) {
  const baseline = byTest(host, 'row-baseline') ?? host;
  const tuned = byTest(host, 'row-tuned') ?? host;
  return {
    status: byTest(host, 'guide-exam')?.dataset.status,
    baseline: {
      score: textOf(baseline, 'row-verdict'),
      failure: Boolean(byTest(baseline, 'row-failure')),
      sentence: textOf(baseline, 'row-sentence'),
      question: textOf(host, 'score-item')
    },
    tuned: {
      verdict: textOf(tuned, 'row-verdict'),
      state: tuned.dataset.state,
      text: textOf(tuned, tuned.dataset.state === 'same' ? 'tuned-same' : 'row-sentence'),
      compare: Boolean(byTest(host, 'tuned-compare'))
    }
  };
}

const at = (item_id: string, seed: number): Featured => ({ item_id, seed });

describe('the guide', () => {
  it.each(['a', 'b'] as const)(
    'shows fixture %s: the training item, the test item, both rows and the whole test set',
    async variant => {
      const { data, host, section } = await guideOf(variant);
      const expected = expectedOf(variant, data);
      const { teaching } = data.guide;
      expect(byTest(host, 'guide-teaching')?.dataset.item).toBe(teaching.example.item_id);
      expect(textOf(host, 'teaching-prompt')).toContain(teaching.example.prompt);
      expect(textOf(host, 'teaching-note')).toBe(teaching.note);
      teaching.example.gold.forEach(call => expect(textOf(host, 'teaching-gold')).toContain(call.company ?? ''));
      expect(byTest(host, 'guide-exam')?.dataset.item).toBe(expected.item.item_id);
      await vi.waitFor(() => expect(textOf(host, 'exam-prompt')).toContain(expected.detail.prompt));
      expect(shownOf(host)).toEqual(shouldShow(expected));
      expect(byTest(host, 'whole-result')).not.toBeNull();
      expect(refCount(section)).toBeGreaterThan(0);
      expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
      const other = variant === 'a' ? 'b' : 'a';
      expect(wrongRefs(section, documentsOf(other, fixtureData(other)))).not.toEqual([]);
    }
  );

  it('takes the training item, its note and the test item from the files: the two fixtures differ in each', async () => {
    const shown = async (variant: Variant) => {
      const { host } = await guideOf(variant);
      await vi.waitFor(() => expect(textOf(host, 'exam-prompt')).toBeTruthy());
      const texts = ['teaching-prompt', 'teaching-note', 'exam-prompt', 'whole-bar-D'].map(test => textOf(host, test));
      mounted?.unmount();
      mounted = undefined;
      return texts;
    };
    const [a, b] = [await shown('a'), await shown('b')];
    a.forEach((text, index) => {
      expect(text).toBeTruthy();
      expect(text).not.toBe(b[index]);
    });
  });

  it('reads both item counts from the manifest: an edited copy changes the intro and both cards', async () => {
    const { host, section, data } = await guideOf('a', undefined, copy =>
      copy.manifest.datasets.forEach(entry => Object.assign(entry, { count: entry.split === 'train' ? 777 : 333 }))
    );
    expect(textOf(host, 'guide-intro')).toContain('777');
    expect(textOf(host, 'guide-intro')).toContain('333');
    expect(textOf(host, 'teaching-split')).toContain('777');
    expect(textOf(host, 'exam-split')).toContain('333');
    expect(wrongRefs(section, documentsOf('a', data))).toEqual([]);
  });

  it("titles the guide by the test item's kind and names what a clarify item's user left out", async () => {
    const { data, host } = await guideOf('a');
    expect(expectedOf('a', data).item.kind).toBe('clarify');
    await vi.waitFor(() => expect(textOf(host, 'guide-title')).toContain('哪家公司'));
    mounted?.unmount();
    const single = await guideOf('a', at('te-0001', data.caseIndex.showcase.featured.seed));
    expect(textOf(single.host, 'guide-title')).toBe(KIND_TITLES.single([]));
  });

  it('keeps group letters, run ids and seeds out of the guide, and says the labelling limit once', async () => {
    const { data, section } = await guideOf('a');
    await vi.waitFor(() => expect(byTest(section, 'exam-prompt')).not.toBeNull());
    const text = section.textContent ?? '';
    expect(data.runs.runs.map(run => run.run).filter(run => text.includes(run))).toEqual([]);
    expect(text).not.toMatch(/LoRA|E1|seed|(^|[^A-Za-z])[A-D]([^A-Za-z]|$)/);
    expect(text.split(reviewNoteOf(data.runs.datasets, data.caseIndex.showcase.split) ?? '')).toHaveLength(2);
  });
});

describe('the verdicts', () => {
  /** Featured items of fixture a and b that hold each case the guide must show (spec section 9). */
  const CASES: [string, Variant, Featured][] = [
    ['improved, every version right and the same', 'a', at('te-0003', 17)],
    ['regressed, the versions differ', 'a', at('te-0005', 17)],
    ['both right', 'a', at('te-0001', 17)],
    ['a syntax error from the base model', 'a', at('te-0002', 17)],
    ['a schema failure from the base model', 'a', at('te-0004', 17)],
    ['every version wrong with the same answer', 'b', at('te-0007', 42)],
    ['three different answers', 'b', at('te-0006', 42)]
  ];

  it.each(CASES)('shows %s as the files say', async (_, variant, featured) => {
    const { data, host } = await guideOf(variant, featured);
    expect(shownOf(host)).toEqual(shouldShow(expectedOf(variant, data)));
  });

  it('reverses the colours and the scoring question between the improved and the regressed item', async () => {
    const improved = await guideOf('a');
    const before = {
      baseline: byTest(improved.host, 'row-baseline')?.className,
      question: textOf(improved.host, 'score-item')
    };
    mounted?.unmount();
    const regressed = await guideOf('a', improved.data.caseIndex.showcase.regressed);
    const after = {
      baseline: byTest(regressed.host, 'row-baseline')?.className,
      question: textOf(regressed.host, 'score-item')
    };
    expect(before.baseline).toContain(EXACT_VERDICTS.false.panel);
    expect(after.baseline).toContain(EXACT_VERDICTS.true.panel);
    expect([before.question, after.question]).toEqual([SCORE_LABELS.wrong, SCORE_LABELS.right]);
  });

  it("counts the versions read so far and guesses none while a version's output is missing", async () => {
    const data = serveFixture('a');
    const [missing] = data.guide.versions;
    vi.mocked(getCaseDetail).mockImplementation(async input => {
      const detail: CaseDetail = structuredClone(fixtureDetail('a', input));
      delete detail.runs[missing?.run ?? ''];
      return detail;
    });
    mounted = await mountPage(DashboardPage);
    const { host } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'row-tuned')?.dataset.state).toBe('loading'));
    const total = data.guide.versions.length;
    expect(textOf(host, 'row-tuned')).toContain(TUNED_TEXT.loading(total - 1, total));
    expect(byTest(host, 'tuned-same')).toBeNull();
    expect(byTest(host, 'tuned-compare')).toBeNull();
  });

  it('shows an error and a retry when the detail cannot be read, then the decisions', async () => {
    const data = serveFixture('a');
    const { featured } = data.caseIndex.showcase;
    let failed = false;
    vi.mocked(getCaseDetail).mockImplementation(async input => {
      const fail = input.item === featured.item_id && !failed;
      failed = failed || fail;
      return fail ? Promise.reject({ source: 'http', message: 'status 404', status: 404 }) : fixtureDetail('a', input);
    });
    mounted = await mountPage(DashboardPage);
    const { host } = mounted;
    const card = () => byTest(host, 'guide-exam');
    await vi.waitFor(() => expect(card()?.querySelector('[data-test="load-error"]')).toBeTruthy());
    expect(byTest(host, 'row-baseline')?.querySelector('[data-test="row-sentence"]')).toBeNull();
    expect(textOf(host, 'row-verdict')).toBeTruthy();
    card()?.querySelector<HTMLElement>('[data-test="load-error"] button')?.click();
    await vi.waitFor(() => expect(textOf(host, 'exam-prompt')).toBeTruthy());
    expect(card()?.querySelector('[data-test="load-error"]')).toBeNull();
  });
});

describe('the ways out of the guide', () => {
  it('opens the scoring of the featured item with its comparison, seed and status', async () => {
    const { data, host, router } = await guideOf('a');
    const expected = expectedOf('a', data);
    byTest(host, 'score-item')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    expect(router.currentRoute.value.query).toEqual({
      cmp: data.caseIndex.showcase.comparison,
      split: data.caseIndex.showcase.split,
      seed: String(data.caseIndex.showcase.featured.seed),
      status: expected.row.status,
      item: expected.item.item_id
    });
  });

  it('opens the regressed item the case index names', async () => {
    const { data, host, router } = await guideOf('a');
    const { regressed } = data.caseIndex.showcase;
    byTest(host, 'score-regressed')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    expect(router.currentRoute.value.query).toMatchObject({
      item: regressed.item_id,
      seed: String(regressed.seed),
      status: 'regressed'
    });
  });

  it('opens the whole results on the main metric', async () => {
    const { data, host, router } = await guideOf('a');
    byTest(host, 'to-results')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#results'));
    expect(router.currentRoute.value.query).toMatchObject({
      cmp: data.caseIndex.showcase.comparison,
      metric: data.experiments.primary.metric
    });
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXACT_VERDICTS, FIRST_SCREEN_SCORE_ID, STATUS_STYLES } from '@/constants';
import { getCaseDetail, type CaseDetail, type RunDetail } from '@/service/api/data';
import { ANSWER_TEXT, SCORING_TEXT, VERSION_MODES, WHY_TEXT } from '@/views/cases/constants';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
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

const MAIN = 'e1-B..e1-D';

/** A shared link to one item of the main comparison at a seed, opening the scoring. */
const linkTo = (item: string, seed: number | null, extra = '') =>
  `/?cmp=${MAIN}&split=test&seed=${seed}&item=${item}${extra}#cases`;

async function mountAt(path: string, ready: string) {
  mounted = await mountPage(DashboardPage, path);
  const { host, router } = mounted;
  await vi.waitFor(() => expect(byTest(host, ready)).not.toBeNull());
  const section = byTest(host, 'section-cases');
  if (!section) {
    throw new Error('no cases section');
  }
  return { host, router, section };
}

/** The page on a fixture at an address, once the scoring shows an item. */
async function scoringAt(variant: Variant, path: string, edit?: (data: FixtureData) => void) {
  const data = serveFixture(variant, edit);
  return { data, ...(await mountAt(path, 'scoring-item')) };
}

const textOf = (root: ParentNode, test: string) => byTest(root, test)?.textContent ?? '';
const cellOf = (root: ParentNode, check: string, side: string) => textOf(root, `check-${check}-${side}`);
const markOf = (root: ParentNode, check: string, side: string) =>
  byTest(root, `check-${check}-${side}`)?.querySelector<HTMLElement>('[data-test="check-mark"]')?.dataset.ok;
/** Opens the technical details and waits for the check table in them. */
async function waitForChecks(root: ParentNode) {
  await vi.waitFor(() => expect(byTest(root, 'details-toggle')).not.toBeNull());
  byTest(root, 'details-toggle')?.click();
  await vi.waitFor(() => expect(byTest(root, 'check-table')).not.toBeNull());
}

/** The page's text outside the technical details, the part a reader sees without asking. */
function guideText(section: HTMLElement) {
  const copy = section.cloneNode(true);
  if (!(copy instanceof HTMLElement)) {
    throw new Error('no copy');
  }
  copy.querySelector('[data-test="technical-details"]')?.remove();
  return copy.textContent ?? '';
}

/** A deferred answer: a promise and the function that settles it. */
function deferred<T>() {
  let settle: (value: T) => void = () => undefined;
  const promise = new Promise<T>(resolve => {
    settle = resolve;
  });
  return { promise, settle };
}

/** Every item of the main comparison at a seed, with its row, its index entry and its detail. */
const entriesAt = (variant: Variant, seed: number) =>
  fixtureData(variant).caseIndex.items.flatMap(item =>
    item.comparisons
      .filter(row => row.comparison === MAIN && row.seed === seed)
      .map(row => ({ item, row, detail: fixtureDetail(variant, { split: item.split, item: item.item_id }) }))
  );
type Entry = ReturnType<typeof entriesAt>[number];

/** The two sides of an entry: the column each is in, its run and the run's detail. */
const sidesOf = (entry: Entry) => [
  { side: 'baseline', run: entry.row.baseline_run, detail: entry.detail.runs[entry.row.baseline_run] },
  { side: 'candidate', run: entry.row.candidate_run, detail: entry.detail.runs[entry.row.candidate_run] }
];

/** The first entry with a side whose detail passes a test, and that side. */
function findSide(variant: Variant, test: (run: RunDetail) => boolean) {
  const found = entriesAt(variant, fixtureData(variant).caseIndex.showcase.featured.seed).flatMap(entry =>
    sidesOf(entry).flatMap(side => (side.detail && test(side.detail) ? [{ entry, side: side.side }] : []))
  )[0];
  if (!found) {
    throw new Error('fixture has no such side');
  }
  return found;
}

/** An item of the main comparison whose status differs between two seeds, with those two rows. */
function statusChangeOf(variant: Variant) {
  const found = fixtureData(variant).caseIndex.items.flatMap(item => {
    const rows = item.comparisons.filter(row => row.comparison === MAIN);
    const second = rows.find(row => row.status !== rows[0]?.status);
    return rows[0] && second ? [{ item, first: rows[0], second }] : [];
  })[0];
  if (!found) {
    throw new Error('fixture has no item whose status changes with the seed');
  }
  return found;
}

/** A subset of the index by its id. */
function subsetOf(data: FixtureData, id: string) {
  const subset = data.caseIndex.subsets.find(candidate => candidate.id === id);
  if (!subset) {
    throw new Error(`fixture has no subset ${id}`);
  }
  return subset;
}

/** A row of a comparison whose left side has a run per version, its version's name and another version. */
function bothSidesOf(variant: Variant) {
  const data = fixtureData(variant);
  const found = data.caseIndex.items
    .flatMap(item => item.comparisons.map(entry => ({ item, entry })))
    .find(({ item, entry }) =>
      item.comparisons.some(other => other.comparison === entry.comparison && other.baseline_run !== entry.baseline_run)
    );
  const named = data.guide.versions.find(version => version.seed === found?.entry.seed);
  const other = data.guide.versions.find(version => version.seed !== found?.entry.seed);
  if (!found || !named || !other) {
    throw new Error('fixture has no comparison whose left side changes with a named version');
  }
  return { ...found, named, other };
}

/** The plain names of a comparison's two cells, baseline first, as the export gives them. */
function plainNamesOf(data: FixtureData, id: string) {
  const comparison = data.experiments.comparisons.find(candidate => candidate.id === id);
  const cells = data.experiments.experiments.find(experiment => experiment.id === comparison?.experiment)?.cells ?? [];
  return [comparison?.baseline, comparison?.candidate].map(
    cellId => cells.find(cell => cell.id === cellId)?.plain_label
  );
}

/** The first item of a comparison at its first seed, as a link to its scoring. */
function firstLinkOf(data: FixtureData, id: string) {
  const found = data.caseIndex.items.flatMap(item =>
    item.comparisons.filter(row => row.comparison === id).map(row => ({ item, row }))
  )[0];
  if (!found) {
    throw new Error(`fixture has no item in ${id}`);
  }
  return `/?cmp=${id}&split=${found.item.split}&seed=${found.row.seed}&item=${found.item.item_id}#cases`;
}

const otherAction = (run: RunDetail) =>
  run.pairs.some(pair => pair.gold && pair.prediction && pair.gold.action !== pair.prediction.action);

describe('the scoring of one item', () => {
  it.each(['a', 'b'] as const)(
    'shows fixture %s: the question, every check, each seed and the counts',
    async variant => {
      const { featured, comparison } = fixtureData(variant).caseIndex.showcase;
      const { data, section } = await scoringAt(variant, linkTo(featured.item_id, featured.seed));
      await waitForChecks(section);
      const entry = entriesAt(variant, featured.seed).find(candidate => candidate.item.item_id === featured.item_id);
      if (!entry) {
        throw new Error('no featured entry');
      }
      expect(comparison).toBe(MAIN);
      expect(textOf(section, 'scoring-item')).toBe(featured.item_id);
      expect(textOf(section, 'scoring-status')).toBe(STATUS_STYLES[entry.row.status].label);
      expect(textOf(section, 'scoring-prompt')).toContain(entry.detail.prompt);
      const names = plainNamesOf(data, MAIN);
      sidesOf(entry).forEach(({ side, run }, index) => {
        expect(textOf(section, `answer-name-${side}`)).toContain(names[index]);
        expect(textOf(section, `answer-score-${side}`)).toContain(
          EXACT_VERDICTS[entry.item.runs[run]?.exact ? 'true' : 'false'].score
        );
        expect(textOf(section, `answer-did-${side}`)).not.toBe('');
        expect(textOf(section, `answer-why-${side}`)).not.toBe('');
      });
      const named = fixtureData(variant).guide.versions;
      expect(section.querySelectorAll('[data-test^="version-button-"]')).toHaveLength(named.length);
      expect(byTest(section, `version-button-${featured.seed}`)?.getAttribute('aria-pressed')).toBe('true');
      expect(guideText(section)).not.toMatch(/LoRA|seed|e1-|run/i);
      expect(byTest(section, 'scoring-gold-calls')?.querySelectorAll('[data-test="written-call"]')).toHaveLength(
        entry.detail.gold.length
      );
      sidesOf(entry).forEach(({ side, run, detail }) => {
        expect(markOf(section, 'syntax', side)).toBe(String(detail?.json_syntax_ok));
        expect(cellOf(section, 'exact', side)).toContain(
          EXACT_VERDICTS[entry.item.runs[run]?.exact ? 'true' : 'false'].score
        );
      });
      const seeds = entry.item.comparisons.filter(row => row.comparison === MAIN);
      expect(section.querySelectorAll('[data-test^="seed-row-"]')).toHaveLength(seeds.length);
      expect(byTest(section, `seed-row-${featured.seed}`)?.dataset.current).toBe('true');
      expect(refCount(section)).toBeGreaterThan(0);
      expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    }
  );

  it('reads each run count from the export: an edited copy shows its own numbers', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { data, section } = await scoringAt('a', linkTo(featured.item_id, featured.seed), edited =>
      edited.experiments.experiments
        .flatMap(experiment => experiment.cells.flatMap(cell => cell.counts))
        .forEach(counts => Object.assign(counts, { total: 40, exact: 33 }))
    );
    ['B', 'D'].forEach(side => expect(textOf(section, `run-count-${side}`)).toMatch(/33\D+40/));
    expect(wrongRefs(section, documentsOf('a', data))).toEqual([]);
  });

  it('cannot judge the rows after a syntax failure, and scores the item 0', async () => {
    const { entry, side } = findSide('a', run => !run.json_syntax_ok);
    const { section } = await scoringAt('a', linkTo(entry.item.item_id, entry.row.seed));
    await waitForChecks(section);
    expect(markOf(section, 'syntax', side)).toBe('false');
    ['schema', 'action', 'arguments'].forEach(check =>
      expect(cellOf(section, check, side)).toContain(SCORING_TEXT.undetermined)
    );
    expect(cellOf(section, 'exact', side)).toContain(EXACT_VERDICTS.false.score);
    expect(textOf(section, `answer-why-${side}`)).toContain('輸出不合格式');
  });

  it('counts an output that fails the schema as no calls', async () => {
    const { entry, side } = findSide('a', run => run.json_syntax_ok && !run.schema_ok);
    const { section } = await scoringAt('a', linkTo(entry.item.item_id, entry.row.seed));
    await waitForChecks(section);
    expect(markOf(section, 'schema', side)).toBe('false');
    expect(cellOf(section, 'action', side)).toContain(SCORING_TEXT.zeroCalls);
    expect(cellOf(section, 'arguments', side)).toContain(SCORING_TEXT.zeroCalls);
    expect(textOf(section, `answer-why-${side}`)).toContain('輸出不合格式');
  });

  it('says why in plain words: the wrong action and the missed step, with the gold step named', async () => {
    const missed = (run: RunDetail) => run.pairs.some(each => each.rule === 'missed') && otherAction(run);
    const { entry, side } = findSide('a', missed);
    const { section } = await scoringAt('a', linkTo(entry.item.item_id, entry.row.seed));
    await vi.waitFor(() => expect(textOf(section, `answer-why-${side}`)).not.toBe(''));
    const why = textOf(section, `answer-why-${side}`);
    expect(why).toContain('動作不對');
    expect(why).toContain('少做一步');
    expect(why).not.toContain(WHY_TEXT.match);
  });

  it('says under the table which pairs leave the argument denominator because their actions differ', async () => {
    const { entry } = findSide('a', otherAction);
    const { section } = await scoringAt('a', linkTo(entry.item.item_id, entry.row.seed));
    await waitForChecks(section);
    const notes = [...section.querySelectorAll('[data-test="mismatch-note"]')].map(note => note.textContent ?? '');
    const expected = sidesOf(entry).filter(side => side.detail && otherAction(side.detail));
    expect(notes).toHaveLength(expected.length);
    expect(notes.every(note => note.includes('分母'))).toBe(true);
  });

  it('shows no note when every pair has the gold action', async () => {
    const plain = entriesAt('a', 17).find(entry =>
      sidesOf(entry).every(side => side.detail?.json_syntax_ok && !otherAction(side.detail))
    );
    if (!plain) {
      throw new Error('fixture a has no item without another action');
    }
    const { section } = await scoringAt('a', linkTo(plain.item.item_id, plain.row.seed));
    await waitForChecks(section);
    expect(byTest(section, 'mismatch-note')).toBeNull();
  });

  it('shows the raw output as plain text, markup included', async () => {
    const data = serveFixture('a');
    const { featured } = data.caseIndex.showcase;
    const raw = '<b>not bold</b>{"tool_calls": [';
    vi.mocked(getCaseDetail).mockImplementation(async input => {
      const detail: CaseDetail = fixtureDetail('a', input);
      return {
        ...detail,
        runs: Object.fromEntries(Object.entries(detail.runs).map(([id, run]) => [id, { ...run, output: raw }]))
      };
    });
    const { section } = await mountAt(linkTo(featured.item_id, featured.seed), 'scoring-item');
    await waitForChecks(section);
    byTest(section, 'raw-json-toggle-B')?.click();
    await vi.waitFor(() => expect(byTest(section, 'raw-json-B')).not.toBeNull());
    expect(textOf(section, 'raw-json-B')).toBe(raw);
    expect(byTest(section, 'raw-json-B')?.querySelector('b')).toBeNull();
  });
});

describe('the names of the two columns', () => {
  it.each([MAIN, 'followup-regression-old..followup-regression-new', 'e1-C..e1-D', 'e6a-ft-f16..e6a-ft-q4'])(
    'reads both plain names of %s from the export: an edited copy shows its own names',
    async comparison => {
      const { data, section } = await scoringAt('a', firstLinkOf(fixtureData('a'), comparison), edited =>
        edited.experiments.experiments.forEach(experiment =>
          experiment.cells.forEach(cell => Object.assign(cell, { plain_label: `${experiment.id} 的 ${cell.id} 格` }))
        )
      );
      const [baseline, candidate] = plainNamesOf(data, comparison);
      expect(textOf(section, 'answer-name-baseline')).toContain(baseline);
      expect(textOf(section, 'answer-name-candidate')).toContain(candidate);
      expect(textOf(section, 'point-rule')).toContain(candidate);
    }
  );

  it.each(['followup-regression-old..followup-regression-new', 'e1-C..e1-D', 'e6a-ft-f16..e6a-ft-q4'])(
    'names the two columns of %s apart and without LoRA',
    async comparison => {
      const { section } = await scoringAt('a', firstLinkOf(fixtureData('a'), comparison));
      const names = ['baseline', 'candidate'].map(side => textOf(section, `answer-name-${side}`));
      expect(names[0]).not.toBe(names[1]);
      expect(guideText(section)).not.toMatch(/LoRA/);
    }
  );
});

describe('the paired training item', () => {
  it('sits beside the guide item, with its text, its gold answer and a way to it', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { data, section } = await scoringAt('a', linkTo(featured.item_id, featured.seed));
    expect(textOf(section, 'paired-prompt')).toContain(data.guide.teaching.example.prompt);
    expect(textOf(section, 'paired-gold')).not.toBe('');
    expect(byTest(section, 'to-example')?.tagName).toBe('BUTTON');
  });

  it('is not shown on another item of the guide comparison', async () => {
    const { regressed } = fixtureData('a').caseIndex.showcase;
    const { section } = await scoringAt('a', linkTo(regressed.item_id, regressed.seed));
    expect(byTest(section, 'paired-example')).toBeNull();
  });

  it('is not shown, nor are the shortcuts, on the guide item in another comparison', async () => {
    const data = fixtureData('a');
    const { featured } = data.caseIndex.showcase;
    const row = data.caseIndex.items
      .find(item => item.item_id === featured.item_id)
      ?.comparisons.find(candidate => candidate.comparison !== MAIN);
    if (!row) {
      throw new Error('fixture a has the guide item in no other comparison');
    }
    const { section } = await scoringAt(
      'a',
      `/?cmp=${row.comparison}&split=test&seed=${row.seed}&item=${featured.item_id}#cases`
    );
    expect(byTest(section, 'paired-example')).toBeNull();
    expect(section.querySelector('[data-test^="shortcut-"]')).toBeNull();
  });
});

describe('the address', () => {
  it('restores a shared link with its comparison, seed, status and item', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { section, router } = await scoringAt('a', linkTo(featured.item_id, featured.seed, '&status=improved'));
    expect(router.currentRoute.value.hash).toBe('#cases');
    expect(textOf(section, 'scoring-item')).toBe(featured.item_id);
    expect(textOf(section, 'scoring-status')).toBe(STATUS_STYLES.improved.label);
    expect(textOf(section, 'filter-note')).toContain(STATUS_STYLES.improved.label);
    expect(byTest(section, `version-button-${featured.seed}`)?.getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps the item when the seed changes, with its status at that seed, past the status filter', async () => {
    const { item, first, second } = statusChangeOf('a');
    const { section, router } = await scoringAt('a', linkTo(item.item_id, first.seed, `&status=${first.status}`));
    const baseline = textOf(section, 'answer-score-baseline');
    byTest(section, `version-button-${second.seed}`)?.click();
    await vi.waitFor(() =>
      expect(byTest(section, `version-button-${second.seed}`)?.getAttribute('aria-pressed')).toBe('true')
    );
    expect(router.currentRoute.value.query).toMatchObject({ seed: String(second.seed), status: first.status });
    expect(textOf(section, 'scoring-item')).toBe(item.item_id);
    expect(textOf(section, 'scoring-status')).toBe(STATUS_STYLES[second.status].label);
    expect(textOf(section, 'answer-score-baseline')).toBe(baseline);
    expect(textOf(section, 'scoring-live')).toContain(item.item_id);
  });

  it('says the left column changes too where both sides have a run per version, and names its version', async () => {
    const { item, entry, named, other } = bothSidesOf('a');
    const { section, router } = await scoringAt(
      'a',
      `/?cmp=${entry.comparison}&split=${item.split}&seed=${entry.seed}&item=${item.item_id}#cases`
    );
    expect(textOf(section, 'version-buttons')).toContain(VERSION_MODES.both.title);
    expect(byTest(section, 'answers')?.querySelector('[data-test="version-buttons"]')).toBeNull();
    ['baseline', 'candidate'].forEach(side =>
      expect(textOf(section, `answer-name-${side}`)).toContain(ANSWER_TEXT.version(named.name))
    );
    byTest(section, `version-button-${other.seed}`)?.click();
    await vi.waitFor(() => expect(textOf(section, 'answer-name-baseline')).toContain(ANSWER_TEXT.version(other.name)));
    expect(router.currentRoute.value.query).toMatchObject({ seed: String(other.seed), item: item.item_id });
  });

  it('puts the version buttons under the fine-tuned column when the left side has one run', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { data, section } = await scoringAt('a', linkTo(featured.item_id, featured.seed));
    const named = data.guide.versions.find(version => version.seed === featured.seed);
    expect(byTest(section, 'answer-candidate')?.querySelector('[data-test="version-buttons"]')).not.toBeNull();
    expect(textOf(section, 'version-note')).toBe(VERSION_MODES.candidate.note);
    expect(textOf(section, 'answer-name-baseline')).not.toContain(ANSWER_TEXT.version(named?.name ?? ''));
  });

  it('marks an item the filters leave out and offers to clear them, keeping the item', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const entry = entriesAt('a', featured.seed).find(candidate => candidate.item.item_id === featured.item_id);
    const other = Object.keys(STATUS_STYLES).find(status => status !== entry?.row.status);
    const { section, router } = await scoringAt('a', linkTo(featured.item_id, featured.seed, `&status=${other}`));
    expect(textOf(section, 'not-in-filter')).toContain(ANSWER_TEXT.notInFilter);
    byTest(section, 'filter-note')?.querySelector<HTMLElement>('button')?.click();
    await vi.waitFor(() => expect(byTest(section, 'filter-note')).toBeNull());
    expect(textOf(section, 'scoring-item')).toBe(featured.item_id);
    expect(router.currentRoute.value.query.status).toBeUndefined();
  });

  it('shows the item chosen last when an earlier item answers late', async () => {
    serveFixture('a');
    const { featured, regressed } = fixtureData('a').caseIndex.showcase;
    const late = deferred<CaseDetail>();
    vi.mocked(getCaseDetail).mockImplementation(async input =>
      input.item === featured.item_id ? late.promise : fixtureDetail('a', input)
    );
    const { section } = await mountAt(linkTo(featured.item_id, featured.seed), 'scoring-item');
    byTest(section, `shortcut-${regressed.item_id}`)?.click();
    const wanted = fixtureDetail('a', { split: 'test', item: regressed.item_id }).prompt;
    await vi.waitFor(() => expect(textOf(section, 'scoring-prompt')).toContain(wanted));
    late.settle(fixtureDetail('a', { split: 'test', item: featured.item_id }));
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(textOf(section, 'scoring-item')).toBe(regressed.item_id);
    expect(textOf(section, 'scoring-prompt')).toContain(wanted);
  });

  it('opens the guide comparison on the guide item when the address names none', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { section, router } = await scoringAt('a', '/#cases');
    expect(textOf(section, 'scoring-item')).toBe(featured.item_id);
    expect(byTest(section, 'paired-example')).not.toBeNull();
    expect(byTest(section, `shortcut-${featured.item_id}`)?.getAttribute('aria-pressed')).toBe('true');
    expect(byTest(section, `version-button-${featured.seed}`)?.getAttribute('aria-pressed')).toBe('true');
    byTest(section, 'details-toggle')?.click();
    await vi.waitFor(() => expect(textOf(section, 'details-comparison')).toContain(MAIN));
    expect(router.currentRoute.value.query.cmp).toBeUndefined();
  });

  it('opens the first item that passes the filters when the guide item does not', async () => {
    const data = fixtureData('a');
    const { featured } = data.caseIndex.showcase;
    const status = entriesAt('a', featured.seed).find(entry => entry.item.item_id === featured.item_id)?.row.status;
    const other = entriesAt('a', featured.seed).find(entry => entry.row.status !== status);
    if (!other) {
      throw new Error('fixture a has one status only');
    }
    const { section } = await scoringAt('a', `/?status=${other.row.status}#cases`);
    expect(textOf(section, 'scoring-item')).not.toBe(featured.item_id);
    expect(textOf(section, 'scoring-status')).toBe(STATUS_STYLES[other.row.status].label);
    expect(byTest(section, 'not-in-filter')).toBeNull();
  });

  it('names an item the comparison does not have at that seed, and offers the switcher', async () => {
    serveFixture('a');
    const { section } = await mountAt(linkTo('te-9999', 17), 'scoring-not-found');
    expect(textOf(section, 'scoring-not-found')).toContain('te-9999');
    expect(byTest(section, 'item-switcher')).not.toBeNull();
  });

  it('says when no item passes the filters, keeps them and offers to clear them', async () => {
    const data = serveFixture('a');
    const comparison = Object.keys(data.caseIndex.all_seeds_regressed)[0];
    expect(data.caseIndex.all_seeds_regressed[comparison ?? '']).toEqual([]);
    const { section } = await mountAt(`/?cmp=${comparison}&split=test&seed=all&status=regressed#cases`, 'no-match');
    expect(textOf(section, 'filter-note')).toContain(SCORING_TEXT.everySeed);
    expect(byTest(section, 'filter-note')?.querySelector('button')?.textContent).toContain(SCORING_TEXT.clear);
  });
});

describe('the filters from a finding', () => {
  it('opens a subset on its first item, counts the items that pass, and clears the filter', async () => {
    const data = serveFixture('a');
    mounted = await mountPage(DashboardPage, '/#analysis');
    const { host, router } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'evidence-still-missing-risk')).not.toBeNull());
    byTest(host, 'evidence-still-missing-risk')?.click();
    const subset = subsetOf(data, 'still-missing');
    await vi.waitFor(() => expect(textOf(host, 'filter-note')).toContain(SCORING_TEXT.subset(subset.id)));
    const shown = textOf(host, 'scoring-item');
    expect(subset.items).toContain(shown);
    expect(textOf(host, 'filter-note')).toContain(SCORING_TEXT.matching(subset.items.length));
    byTest(host, 'filter-note')?.querySelector<HTMLElement>('button')?.click();
    await vi.waitFor(() => expect(byTest(host, 'filter-note')).toBeNull());
    expect(textOf(host, 'scoring-item')).toBe(shown);
    expect(router.currentRoute.value.query).toMatchObject({ item: shown });
  });
});

describe('the way in and the way back', () => {
  /** The guide on fixture a, with one of its buttons into the scoring. */
  async function guideWith(test: 'score-item' | 'score-regressed') {
    const data = serveFixture('a');
    mounted = await mountPage(DashboardPage);
    const { host, router } = mounted;
    const button = () => byTest(host, 'guide-exam')?.querySelector<HTMLElement>(`[data-test="${test}"]`);
    await vi.waitFor(() => expect(button()).toBeTruthy());
    return { data, host, router, button };
  }

  it.each([
    ['score-item', 'featured'],
    ['score-regressed', 'regressed']
  ] as const)(
    'opens the %s item from the guide and comes back to it with the focus on that button',
    async (test, which) => {
      const { data, host, router, button } = await guideWith(test);
      const before = { ...router.currentRoute.value.query };
      button()?.click();
      await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
      const item = data.caseIndex.showcase[which].item_id;
      await vi.waitFor(() => expect(textOf(host, 'scoring-item')).toBe(item));
      byTest(host, 'back-to-overview')?.click();
      await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual(before));
      await vi.waitFor(() => expect(document.activeElement).toBe(button()));
    }
  );

  it('goes to the first screen from a shared link, with the focus on its scoring button', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { host, router } = await scoringAt('a', linkTo(featured.item_id, featured.seed));
    byTest(host, 'back-to-overview')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#overview'));
    await vi.waitFor(() => expect(document.activeElement?.id).toBe(FIRST_SCREEN_SCORE_ID));
  });

  it('reaches the items, the versions, the details, the raw output and the way back by keyboard', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { section } = await scoringAt('a', linkTo(featured.item_id, featured.seed));
    await waitForChecks(section);
    const tests = [
      'item-switcher',
      `shortcut-${featured.item_id}`,
      `version-button-${featured.seed}`,
      'details-toggle',
      'raw-json-toggle-B',
      'raw-json-toggle-D',
      'back-to-overview'
    ];
    const controls = tests.map(test => byTest(section, test));
    expect(controls.map(control => control?.tagName)).toEqual(Array(controls.length).fill('BUTTON'));
    expect(controls.some(control => control?.getAttribute('tabindex') === '-1')).toBe(false);
  });

  it('shows an error and a retry when the detail cannot be read, without judging the item', async () => {
    const data = serveFixture('a');
    const { featured } = data.caseIndex.showcase;
    let failed = false;
    vi.mocked(getCaseDetail).mockImplementation(async input => {
      const fail = !failed;
      failed = true;
      return fail ? Promise.reject({ source: 'http', message: 'status 404', status: 404 }) : fixtureDetail('a', input);
    });
    const { section } = await mountAt(linkTo(featured.item_id, featured.seed), 'scoring-item');
    await vi.waitFor(() => expect(byTest(section, 'load-error')).not.toBeNull());
    expect(byTest(section, 'check-table')).toBeNull();
    expect(section.textContent).not.toContain(SCORING_TEXT.undetermined);
    byTest(section, 'load-error')?.querySelector<HTMLElement>('button')?.click();
    await waitForChecks(section);
  });
});

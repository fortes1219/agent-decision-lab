import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXACT_VERDICTS, FIRST_SCREEN_SCORE_ID, STATUS_STYLES } from '@/constants';
import { getCaseDetail, type CaseDetail, type RunDetail } from '@/service/api/data';
import { SCORING_TEXT } from '@/views/cases/constants';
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
  getCaseDetail: vi.fn()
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
const waitForChecks = (root: ParentNode) => vi.waitFor(() => expect(byTest(root, 'check-table')).not.toBeNull());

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
  });

  it('counts an output that fails the schema as no calls', async () => {
    const { entry, side } = findSide('a', run => run.json_syntax_ok && !run.schema_ok);
    const { section } = await scoringAt('a', linkTo(entry.item.item_id, entry.row.seed));
    await waitForChecks(section);
    expect(markOf(section, 'schema', side)).toBe('false');
    expect(cellOf(section, 'action', side)).toContain(SCORING_TEXT.zeroCalls);
    expect(cellOf(section, 'arguments', side)).toContain(SCORING_TEXT.zeroCalls);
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
    const { section } = await mountAt(linkTo(featured.item_id, featured.seed), 'check-table');
    byTest(section, 'raw-json-toggle-B')?.click();
    await vi.waitFor(() => expect(byTest(section, 'raw-json-B')).not.toBeNull());
    expect(textOf(section, 'raw-json-B')).toBe(raw);
    expect(byTest(section, 'raw-json-B')?.querySelector('b')).toBeNull();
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
    expect(byTest(section, `seed-row-${featured.seed}`)?.dataset.current).toBe('true');
  });

  it('keeps the item when the seed changes, with its status at that seed, past the status filter', async () => {
    const { item, first, second } = statusChangeOf('a');
    const { section, router } = await scoringAt('a', linkTo(item.item_id, first.seed, `&status=${first.status}`));
    await router.push({ query: { ...router.currentRoute.value.query, seed: String(second.seed) }, hash: '#cases' });
    await vi.waitFor(() => expect(byTest(section, `seed-row-${second.seed}`)?.dataset.current).toBe('true'));
    expect(textOf(section, 'scoring-item')).toBe(item.item_id);
    expect(textOf(section, 'scoring-status')).toBe(STATUS_STYLES[second.status].label);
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
    mounted = await mountPage(DashboardPage);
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
  /** The first screen on fixture a at an address, with its scoring button. */
  async function firstScreenAt(path = '/') {
    const data = serveFixture('a');
    mounted = await mountPage(DashboardPage, path);
    const { host, router } = mounted;
    const button = () => byTest(host, 'first-screen')?.querySelector<HTMLElement>('[data-test="score-item"]');
    await vi.waitFor(() => expect(button()).toBeTruthy());
    return { data, host, router, button };
  }

  it('opens the shown item from the first screen and comes back to it with the focus on that button', async () => {
    const { data, host, router, button } = await firstScreenAt(`/?cmp=${MAIN}&split=test&seed=17&item=te-0001`);
    const before = { ...router.currentRoute.value.query };
    button()?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    expect(router.currentRoute.value.query).toMatchObject({ cmp: data.caseIndex.showcase.comparison, item: 'te-0001' });
    await vi.waitFor(() => expect(textOf(host, 'scoring-item')).toBe('te-0001'));
    byTest(host, 'back-to-overview')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual(before));
    await vi.waitFor(() => expect(document.activeElement).toBe(button()));
    expect(byTest(host, 'decision-card')?.dataset.item).toBe('te-0001');
  });

  it('comes back to the regressed case with the focus on its own button', async () => {
    const { data, host, router } = await firstScreenAt();
    byTest(host, 'regressed-toggle')?.click();
    const regressedButton = () =>
      byTest(host, 'regressed-case')?.querySelector<HTMLElement>('[data-test="score-item"]');
    await vi.waitFor(() => expect(regressedButton()).toBeTruthy());
    regressedButton()?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    await vi.waitFor(() => expect(textOf(host, 'scoring-item')).toBe(data.caseIndex.showcase.regressed.item_id));
    byTest(host, 'back-to-overview')?.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(regressedButton()));
  });

  it('goes to the first screen from a shared link, with the focus on its scoring button', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { host, router } = await scoringAt('a', linkTo(featured.item_id, featured.seed));
    byTest(host, 'back-to-overview')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#overview'));
    await vi.waitFor(() => expect(document.activeElement?.id).toBe(FIRST_SCREEN_SCORE_ID));
  });

  it('reaches the item and seed menus, the raw output and the way back by keyboard', async () => {
    const { featured } = fixtureData('a').caseIndex.showcase;
    const { section } = await scoringAt('a', linkTo(featured.item_id, featured.seed));
    await waitForChecks(section);
    const controls = ['item-switcher', 'seed-select', 'raw-json-toggle-B', 'raw-json-toggle-D', 'back-to-overview'].map(
      test => byTest(section, test)
    );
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

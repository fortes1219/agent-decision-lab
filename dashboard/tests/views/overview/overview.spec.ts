import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCaseDetail, type CaseDetail, type CaseDetailInput } from '@/service/api/data';
import { FindingsSchema } from '@/service/schema/findings';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { FORMAT_FAILURES } from '@/constants';
import { FIRST_SCREEN_FINDING_IDS, KIND_TITLES, LIMITS } from '@/views/overview/constants';
import { serveFixture } from '../../helpers/api';
import {
  DASHBOARD,
  documentsOf,
  fixtureData,
  fixtureDetail,
  type FixtureData,
  type Variant
} from '../../helpers/fixtures';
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

const sectionOf = (host: HTMLElement) => {
  const section = byTest(host, 'section-overview');
  if (!section) {
    throw new Error('no overview section');
  }
  return section;
};

/** Mounts the page at an address and waits until the shown item's two decisions are read. */
async function overviewOf(variant: Variant, path = '/') {
  const data = serveFixture(variant);
  mounted = await mountPage(DashboardPage, path);
  const { host, router } = mounted;
  await vi.waitFor(() =>
    expect(host.querySelectorAll('[data-test="decision-card"] [data-test="side-sentence"]')).toHaveLength(2)
  );
  return { data, host, section: sectionOf(host), router };
}

/** What the fixture says about an item at a seed of the showcase comparison. */
function expectedOf(data: FixtureData, variant: Variant, item: string, seed: number) {
  const { showcase } = data.caseIndex;
  const entry = data.caseIndex.items.find(
    candidate => candidate.split === showcase.split && candidate.item_id === item
  );
  const row = entry?.comparisons.find(
    candidate => candidate.comparison === showcase.comparison && candidate.seed === seed
  );
  if (!entry || !row) {
    throw new Error(`${item} has no row at seed ${seed}`);
  }
  const detail = fixtureDetail(variant, { split: entry.split, item });
  return {
    entry,
    row,
    detail,
    runs: [row.baseline_run, row.candidate_run].map(run => ({
      run,
      outcome: entry.runs[run],
      detail: detail.runs[run]
    }))
  };
}

const textOf = (host: HTMLElement, test: string) => byTest(host, test)?.textContent ?? '';

const sideTexts = (host: HTMLElement) =>
  [...host.querySelectorAll<HTMLElement>('[data-test="decision-card"] [data-test^="side-"][data-exact]')].map(side => ({
    exact: side.dataset.exact,
    text: side.textContent ?? '',
    calls: side.querySelectorAll('[data-test="written-call"]').length,
    failure: side.querySelector('[data-test="side-failure"]')?.textContent ?? ''
  }));

describe('the first screen', () => {
  it.each(['a', 'b'] as const)(
    'shows fixture %s: its preselected item, both decisions and the whole set',
    async variant => {
      const { data, host, section } = await overviewOf(variant);
      const { featured } = data.caseIndex.showcase;
      const expected = expectedOf(data, variant, featured.item_id, featured.seed);
      expect(byTest(host, 'decision-card')?.dataset.item).toBe(featured.item_id);
      expect(byTest(host, 'decision-prompt')?.textContent).toContain(expected.detail.prompt);
      expect(sideTexts(host).map(side => side.exact)).toEqual(expected.runs.map(run => String(run.outcome?.exact)));
      const words = details(expected).map(detail => shownOf(detail).word);
      expect(sideTexts(host).map((side, index) => side.text.includes(words[index] ?? '\0'))).toEqual([true, true]);
      expect(refCount(section)).toBeGreaterThan(0);
      expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
      const other = variant === 'a' ? 'b' : 'a';
      expect(wrongRefs(section, documentsOf(other, fixtureData(other)))).not.toEqual([]);
    }
  );

  it('draws the candidate bar from its fixture: the two fixtures differ there', async () => {
    const shown = async (variant: Variant) => {
      const { host } = await overviewOf(variant);
      const text = byTest(host, 'whole-set-bar-D')?.textContent?.trim();
      mounted?.unmount();
      mounted = undefined;
      return text;
    };
    const [a, b] = [await shown('a'), await shown('b')];
    expect(a).toBeTruthy();
    expect(a).not.toBe(b);
  });

  it('counts the format gap from the exported counts: an edited copy changes every number', async () => {
    // Both fixtures share the baseline's outputs, so its counts are the same in both; edit a copy instead.
    const counts = { total: 40, valid: 33, exact: 11, valid_not_exact: 22 };
    const data = serveFixture('a', copy => {
      const baseline = copy.experiments.experiments
        .find(experiment => experiment.id === 'e1')
        ?.cells.find(cell => cell.id === 'B')?.counts[0];
      Object.assign(baseline ?? {}, counts);
    });
    mounted = await mountPage(DashboardPage);
    const { host } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'format-gap')).not.toBeNull());
    const gap = byTest(host, 'format-gap');
    expect(gap?.textContent).toContain('33 / 40');
    expect(gap?.textContent).toContain('11 / 40');
    expect(gap?.textContent).toContain('22');
    expect(gap && wrongRefs(gap, documentsOf('a', data))).toEqual([]);
  });

  it("titles the item by its kind and names what a clarify item's user left out", async () => {
    const { data, host } = await overviewOf('a');
    const { featured } = data.caseIndex.showcase;
    const expected = expectedOf(data, 'a', featured.item_id, featured.seed);
    expect(expected.entry.kind).toBe('clarify');
    expect(expected.detail.gold.flatMap(call => call.missing ?? [])).toContain('company');
    expect(byTest(host, 'showcase-title')?.textContent).toContain('哪家公司');
    const single = data.caseIndex.items.find(item => item.kind === 'single' && item.split === 'test');
    await mounted?.router.push(`/?item=${single?.item_id}&seed=${featured.seed}`);
    await vi.waitFor(() => expect(byTest(host, 'showcase-title')?.textContent).toBe(KIND_TITLES.single([])));
  });

  it('marks the arguments that differ from the gold answer', async () => {
    const { host } = await overviewOf('a');
    const wrong = [...host.querySelectorAll('[data-test="side-B"] [data-test="wrong-argument"]')].map(
      node => node.textContent
    );
    expect(wrong.length).toBeGreaterThan(0);
    expect(host.querySelectorAll('[data-test="side-D"] [data-test="wrong-argument"]')).toHaveLength(0);
  });
});

/** Every test item at the showcase seed, with what the fixture says about it. */
const itemsAt = (variant: Variant) => {
  const data = fixtureData(variant);
  const { showcase } = data.caseIndex;
  return data.caseIndex.items
    .filter(item => item.split === showcase.split)
    .flatMap(item => {
      const row = item.comparisons.find(
        candidate => candidate.comparison === showcase.comparison && candidate.seed === showcase.featured.seed
      );
      return row ? [expectedOf(data, variant, item.item_id, showcase.featured.seed)] : [];
    });
};
type Expected = ReturnType<typeof expectedOf>;

const details = (expected: Expected) => expected.runs.flatMap(run => (run.detail ? [run.detail] : []));
const repeated = (output: string) => {
  const calls: unknown = JSON.parse(output).tool_calls;
  const texts = Array.isArray(calls) ? calls.map(call => JSON.stringify(call)) : [];
  return new Set(texts).size < texts.length;
};

/** The decisions a fixture must cover (spec section 9), each found in the fixture by what it holds. */
const SCENARIOS: Record<string, (expected: Expected) => boolean> = {
  'both right': expected => expected.row.status === 'both_right',
  'both wrong': expected => expected.row.status === 'both_wrong',
  'a syntax error': expected => details(expected).some(run => !run.json_syntax_ok),
  'a schema failure': expected =>
    details(expected).some(run => run.json_syntax_ok && !run.schema_ok && !repeated(run.output)),
  'repeated calls': expected =>
    details(expected).some(run => run.json_syntax_ok && !run.schema_ok && repeated(run.output))
};

type Detail = ReturnType<typeof details>[number];

const failureOf = (detail: Detail) =>
  [
    { failed: !detail.json_syntax_ok, sentence: FORMAT_FAILURES.syntax.sentence },
    { failed: !detail.schema_ok, sentence: FORMAT_FAILURES.schema.sentence }
  ].find(check => check.failed)?.sentence;

const callWordOf = (detail: Detail) => {
  const call = detail.normalized[0];
  return call?.company ?? call?.action ?? '';
};

/** What a side must show for its run: the failure sentence and no calls, or every call and a call's company or action. */
const shownOf = (detail: Detail) => {
  const failure = failureOf(detail);
  return {
    calls: failure ? 0 : detail.normalized.length,
    failed: Boolean(failure),
    word: failure ?? callWordOf(detail)
  };
};

describe('the verdicts', () => {
  it.each(Object.keys(SCENARIOS))('shows an item with %s from the index and its detail', async name => {
    const expected = itemsAt('a').find(candidate => SCENARIOS[name]?.(candidate));
    expect(expected, `fixture a has no item with ${name}`).toBeDefined();
    if (!expected) {
      throw new Error(`no item with ${name}`);
    }
    const { host } = await overviewOf('a', `/?item=${expected.entry.item_id}&seed=${expected.row.seed}`);
    expect(byTest(host, 'decision-card')?.dataset.status).toBe(expected.row.status);
    const sides = sideTexts(host);
    expect(sides.map(side => side.exact)).toEqual(expected.runs.map(entry => String(entry.outcome?.exact)));
    const shown = details(expected).map(shownOf);
    expect(shown).toHaveLength(expected.runs.length);
    expect(sides.map(side => ({ calls: side.calls, failed: Boolean(side.failure) }))).toEqual(
      shown.map(entry => ({ calls: entry.calls, failed: entry.failed }))
    );
    sides.forEach((side, index) => expect(side.text).toContain(shown[index]?.word));
  });

  it('reverses the verdicts and the outcome between the improved and the regressed showcase items', async () => {
    const { data, host } = await overviewOf('a');
    const { regressed } = data.caseIndex.showcase;
    const improved = {
      card: byTest(host, 'decision-card')?.dataset.status,
      sides: sideTexts(host).map(side => side.exact)
    };
    await mounted?.router.push(`/?item=${regressed.item_id}&seed=${regressed.seed}`);
    await vi.waitFor(() => expect(byTest(host, 'decision-card')?.dataset.item).toBe(regressed.item_id));
    const worse = {
      card: byTest(host, 'decision-card')?.dataset.status,
      sides: sideTexts(host).map(side => side.exact)
    };
    expect([improved.card, worse.card]).toEqual(['improved', 'regressed']);
    expect(improved.sides).toEqual(['false', 'true']);
    expect(worse.sides).toEqual(['true', 'false']);
    expect(byTest(host, 'decision-status')?.className).toContain('warning');
  });

  it('quotes both model names in the outcome, so a Chinese and an English name both read', async () => {
    const { data, host } = await overviewOf('a');
    const { regressed } = data.caseIndex.showcase;
    const names = (outcome: string) => [...outcome.matchAll(/「([^」]+)」/g)].map(match => match[1]);
    expect(names(textOf(host, 'decision-outcome'))).toHaveLength(1);
    await mounted?.router.push(`/?item=${regressed.item_id}&seed=${regressed.seed}`);
    await vi.waitFor(() => expect(byTest(host, 'decision-card')?.dataset.item).toBe(regressed.item_id));
    expect(names(textOf(host, 'decision-outcome'))).toHaveLength(2);
  });

  it('leaves out the regressed case below while the first screen shows that item at that seed', async () => {
    const { data, host } = await overviewOf('a');
    const { regressed } = data.caseIndex.showcase;
    expect(byTest(host, 'regressed-case')?.style.display).toBe('');
    await mounted?.router.push(`/?item=${regressed.item_id}&seed=${regressed.seed}`);
    await vi.waitFor(() => expect(byTest(host, 'decision-card')?.dataset.item).toBe(regressed.item_id));
    expect(byTest(host, 'regressed-case')?.style.display).toBe('none');
  });

  it("never shows the previous item's words after a quick switch", async () => {
    const data = serveFixture('a');
    const { featured, regressed } = data.caseIndex.showcase;
    let release: (detail: CaseDetail) => void = () => undefined;
    vi.mocked(getCaseDetail).mockImplementation((input: CaseDetailInput) =>
      input.item === featured.item_id
        ? new Promise(resolve => {
            release = resolve;
          })
        : Promise.resolve(fixtureDetail('a', input))
    );
    mounted = await mountPage(DashboardPage, `/?item=${featured.item_id}&seed=${featured.seed}`);
    const { host, router } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'decision-card')?.dataset.item).toBe(featured.item_id));
    await router.push(`/?item=${regressed.item_id}&seed=${featured.seed}`);
    const late = fixtureDetail('a', { split: data.caseIndex.showcase.split, item: featured.item_id });
    release(late);
    const next = fixtureDetail('a', { split: data.caseIndex.showcase.split, item: regressed.item_id });
    await vi.waitFor(() => expect(byTest(host, 'decision-prompt')?.textContent).toContain(next.prompt));
    expect(byTest(host, 'decision-card')?.dataset.item).toBe(regressed.item_id);
    expect(byTest(host, 'decision-card')?.textContent).not.toContain(late.prompt);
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
    const card = () => byTest(host, 'decision-card');
    await vi.waitFor(() => expect(card()).not.toBeNull());
    await vi.waitFor(() => expect(card()?.querySelector('[data-test="load-error"]')).not.toBeNull());
    expect(card()?.querySelectorAll('[data-test="side-loading"]')).toHaveLength(2);
    [...(card()?.querySelectorAll<HTMLElement>('[data-test="load-error"] button') ?? [])].forEach(button =>
      button.click()
    );
    await vi.waitFor(() => expect(card()?.querySelectorAll('[data-test="side-sentence"]')).toHaveLength(2));
    expect(card()?.dataset.item).toBe(data.caseIndex.showcase.featured.item_id);
  });
});

describe('the address', () => {
  it('names an item this comparison does not have at that seed, and offers the switcher', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage, '/?item=te-9999');
    const { host } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'item-not-found')?.textContent).toContain('te-9999'));
    expect(byTest(host, 'item-switcher')).not.toBeNull();
    expect(byTest(host, 'decision-card')).toBeNull();
  });

  it('shows the preselected item without a notice when the address names another comparison', async () => {
    const { data, host } = await overviewOf('a', '/?cmp=e1-A..e1-C&item=te-9999');
    expect(byTest(host, 'item-not-found')).toBeNull();
    expect(byTest(host, 'decision-card')?.dataset.item).toBe(data.caseIndex.showcase.featured.item_id);
  });

  it("keeps the item when the seed changes, and shows that seed's candidate run", async () => {
    const { data, host, router } = await overviewOf('a');
    const { featured } = data.caseIndex.showcase;
    const other = data.caseIndex.items[0]?.comparisons.find(
      row => row.comparison === data.caseIndex.showcase.comparison && row.seed !== featured.seed
    );
    if (!other) {
      throw new Error('fixture a has no second seed');
    }
    await router.push(`/?item=${featured.item_id}&seed=${other.seed}`);
    await vi.waitFor(() => expect(textOf(host, 'side-D')).toContain(other.candidate_run));
    expect(byTest(host, 'decision-card')?.dataset.item).toBe(featured.item_id);
    expect(textOf(host, 'side-B')).toContain(other.baseline_run);
  });

  it('opens the 2×2 grid on the main metric and keeps the shown item', async () => {
    const { data, host, router } = await overviewOf('a', '/?item=te-0001&seed=17');
    byTest(host, 'to-grid')?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toMatchObject({
        cmp: data.caseIndex.showcase.comparison,
        metric: data.experiments.primary.metric,
        item: 'te-0001',
        seed: '17'
      })
    );
  });
});

describe('the item switcher', () => {
  it('lists the showcase pair first, then the items by status, each with its summary', async () => {
    const { data, host } = await overviewOf('a');
    byTest(host, 'item-switcher')?.click();
    await vi.waitFor(() => expect(document.body.querySelectorAll('[role="option"]').length).toBeGreaterThan(1));
    const options = [...document.body.querySelectorAll('[role="option"]')].map(option => option.textContent ?? '');
    const { featured, regressed } = data.caseIndex.showcase;
    const summaryOf = (id: string) =>
      data.caseIndex.items.find(item => item.split === 'test' && item.item_id === id)?.summary ?? '';
    expect(
      options
        .slice(0, 2)
        .map(text => text.includes(summaryOf(featured.item_id)) || text.includes(summaryOf(regressed.item_id)))
    ).toEqual([true, true]);
    expect(options[0]).toContain(featured.item_id);
    expect(options[1]).toContain(regressed.item_id);
    const atSeed = data.caseIndex.items.filter(item =>
      item.comparisons.some(row => row.comparison === data.caseIndex.showcase.comparison && row.seed === featured.seed)
    );
    expect(options).toHaveLength(atSeed.length);
  });
});

describe('the summary under the first screen', () => {
  const exported = FindingsSchema.parse(
    JSON.parse(readFileSync(resolve(DASHBOARD, 'public/data/findings.json'), 'utf8'))
  );

  it.each(FIRST_SCREEN_FINDING_IDS)('finds %s in the export and both fixtures, so it is not shown twice', id => {
    const files = [exported, fixtureData('a').findings, fixtureData('b').findings];
    expect(files.map(file => file.findings.some(finding => finding.id === id))).toEqual([true, true, true]);
  });

  it('says each summary once: the first screen states the headline, the format gap and the labelling limit', async () => {
    const { data, section } = await overviewOf('a');
    const kinds = data.findings.findings;
    const said = [...section.querySelectorAll('[data-test^="finding-"], [data-test^="limitation-"]')].map(node =>
      String(node.getAttribute('data-test')).replace(/^(finding|limitation)-/, '')
    );
    expect(said).not.toContain(kinds.find(finding => finding.kind === 'headline')?.id);
    expect(FIRST_SCREEN_FINDING_IDS.filter(id => said.includes(id))).toEqual([]);
    expect(new Set(said).size).toBe(said.length);
    const limits = byTest(section, 'limits')?.textContent ?? '';
    expect([LIMITS.labelled, LIMITS.interval].every(text => limits.includes(text))).toBe(true);
    expect(section.textContent?.split(LIMITS.labelled)).toHaveLength(2);
  });

  it('marks the follow-up risk as another experiment, not the main comparison', async () => {
    const { data, section } = await overviewOf('a');
    const main = data.experiments.comparisons.find(comparison => comparison.id === data.caseIndex.showcase.comparison);
    const note = byTest(section, 'other-experiment');
    expect(note?.textContent).toContain(`${main?.baseline} → ${main?.candidate}`);
    expect(note?.querySelectorAll('[data-ref]').length).toBeGreaterThan(1);
  });

  it.each([
    ['followup-improves', 'ablation', true],
    ['still-missing-risk', 'cases', true],
    ['q4-for-cpu', 'resources', false]
  ] as const)('offers the evidence of %s in %s: %s', async (id, target, offered) => {
    const { data, section } = await overviewOf('a');
    expect(data.findings.findings.find(finding => finding.id === id)?.evidence?.section).toBe(target);
    expect(byTest(section, `finding-${id}`)).not.toBeNull();
    expect(Boolean(byTest(section, `evidence-${id}`))).toBe(offered);
  });

  it("opens a finding's evidence with its comparison, metric and split in the address", async () => {
    const { host, router } = await overviewOf('a');
    byTest(host, 'evidence-followup-improves')?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({
        cmp: 'followup-old..followup-new',
        metric: 'tool_call_set_exact_match',
        split: 'test_followup'
      })
    );
  });
});

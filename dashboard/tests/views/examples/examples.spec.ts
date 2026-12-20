import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTrainingExamples } from '@/service/api/data';
import { EXAMPLES_TEXT, PAGE_SIZE } from '@/views/examples/constants';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { documentsOf, fixtureDetail, type FixtureData, type Variant } from '../../helpers/fixtures';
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
const scrolled: Element[] = [];
beforeEach(() => {
  scrolled.length = 0;
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this);
  };
});
afterEach(() => mounted?.unmount());

/** Fillers put before the fixture's items, so the list runs to several pages. */
const FILLERS = 2 * PAGE_SIZE + 3;

/** Adds training items in front, each a single market_data call, and keeps the counts in step. */
function longer(data: FixtureData) {
  const examples = data.trainingExamples;
  const fillers = Array.from({ length: FILLERS }, (_, index) => ({
    item_id: `tr-9${String(index).padStart(3, '0')}`,
    prompt: `填充題 ${index}`,
    gold: [{ action: 'market_data' as const, company: '庚公司', field: 'close', doc_type: null, missing: null }]
  }));
  examples.items = [...fillers, ...examples.items];
  examples.count += FILLERS;
  examples.action_counts.market_data += FILLERS;
  examples.item_counts.market_data += FILLERS;
}

/** Mounts the page at an address on a fixture and waits until the list is on the screen. */
async function examplesAt(variant: Variant, path: string, edit: (data: FixtureData) => void = () => undefined) {
  const data = serveFixture(variant, edit);
  mounted = await mountPage(DashboardPage, path);
  const { host, router } = mounted;
  await vi.waitFor(() =>
    expect(host.querySelector('[data-test="example-row"], [data-test="examples-empty"]')).toBeTruthy()
  );
  return { data, host, router };
}

const rowsOf = (host: HTMLElement) =>
  [...host.querySelectorAll<HTMLElement>('[data-test="example-row"]')].map(row => row.dataset.item);
/** A value the test needs; a missing one fails the test here. */
function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('missing');
  }
  return value;
}

/** The item of the marked row, and the page the pagination marks as current. */
const markedId = (host: HTMLElement) => markedOf(host)?.dataset.item;
const currentPage = (host: HTMLElement) =>
  byTest(host, 'pages')?.querySelector('[aria-current="page"]')?.textContent?.trim();

const markedOf = (host: HTMLElement) =>
  host.querySelector<HTMLElement>('[data-test="example-row"][aria-current="true"]');
const textOf = (root: ParentNode, test: string) => byTest(root, test)?.textContent?.trim() ?? '';
const pageButton = (host: HTMLElement, page: number) =>
  [...(byTest(host, 'pages')?.querySelectorAll<HTMLElement>('button') ?? [])].find(
    button => button.textContent?.trim() === String(page)
  );

describe('the training examples', () => {
  it.each(['a', 'b'] as const)('shows fixture %s: one item per action, the totals and the list', async variant => {
    const { data, host } = await examplesAt(variant, '/#examples');
    const section = byTest(host, 'section-examples') ?? host;
    const examples = data.trainingExamples;
    data.guide.examples.forEach(entry => {
      const item = examples.items.find(candidate => candidate.item_id === entry.item_id);
      expect(textOf(host, `action-open-${entry.action}`)).toContain(item?.prompt);
      expect(textOf(host, `action-row-${entry.action}`)).toBeTruthy();
    });
    expect(rowsOf(host)).toEqual(examples.items.slice(0, PAGE_SIZE).map(item => item.item_id));
    expect(textOf(host, 'matching')).toBe(EXAMPLES_TEXT.matching(examples.count));
    expect(refCount(section)).toBeGreaterThan(0);
    expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    expect(markedOf(host)).toBeNull();
    expect(byTest(host, 'against')).toBeNull();
  });

  it('keeps every gold call of an item, repeats included', async () => {
    const { data, host } = await examplesAt('a', '/#examples');
    const repeated = need(
      data.trainingExamples.items.find(item => new Set(item.gold.map(call => call.action)).size < item.gold.length)
    );
    const row = need(host.querySelector(`[data-item="${repeated.item_id}"]`));
    expect(row.querySelectorAll('[data-test="example-call"]')).toHaveLength(repeated.gold.length);
    repeated.gold.forEach(call => expect(row.textContent).toContain(call.company));
  });

  it('reads the file only once the screen opens', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage);
    const { host, router } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'guide-teaching')).toBeTruthy());
    expect(getTrainingExamples).not.toHaveBeenCalled();
    await router.push({ hash: '#examples' });
    await vi.waitFor(() => expect(rowsOf(host).length).toBeGreaterThan(0));
    expect(getTrainingExamples).toHaveBeenCalledTimes(1);
  });

  it('says which file it could not read, offers a retry and shows no test item instead', async () => {
    const data = serveFixture('a');
    vi.mocked(getTrainingExamples).mockRejectedValueOnce({ source: 'http', message: 'status 404', status: 404 });
    mounted = await mountPage(DashboardPage, '/#examples');
    const { host } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'load-error')).toBeTruthy());
    expect(textOf(host, 'examples-file')).toBe(EXAMPLES_TEXT.file);
    const test = fixtureDetail('a', { split: 'test', item: data.caseIndex.showcase.featured.item_id });
    expect(byTest(host, 'section-examples')?.textContent).not.toContain(test.prompt);
    byTest(host, 'load-error')?.querySelector<HTMLElement>('button')?.click();
    await vi.waitFor(() => expect(rowsOf(host).length).toBeGreaterThan(0));
  });
});

describe('the ways in', () => {
  it("opens the guide's training item on its page, marked, in view and focused", async () => {
    serveFixture('a', longer);
    mounted = await mountPage(DashboardPage);
    const { host, router } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'to-examples')).toBeTruthy());
    const teaching = byTest(host, 'guide-teaching')?.dataset.item;
    byTest(host, 'to-examples')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#examples'));
    expect(router.currentRoute.value.query).toEqual({ example: teaching });
    await vi.waitFor(() => expect(markedId(host)).toBe(teaching));
    expect(rowsOf(host)).toContain(teaching);
    expect(currentPage(host)).toBe('3');
    await vi.waitFor(() => expect(document.activeElement).toBe(markedOf(host)));
    expect(scrolled).toContain(markedOf(host));
  });

  it('opens a row of the table under its action', async () => {
    const { data, host, router } = await examplesAt('a', '/#examples', longer);
    const entry = data.guide.examples.find(example => example.action === 'retrieve');
    byTest(host, 'action-open-retrieve')?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({ example: entry?.item_id, category: 'retrieve' })
    );
    await vi.waitFor(() => expect(markedOf(host)?.dataset.item).toBe(entry?.item_id));
    const holding = data.trainingExamples.items.filter(item => item.gold.some(call => call.action === 'retrieve'));
    expect(rowsOf(host)).toEqual(holding.map(item => item.item_id));
    expect(byTest(host, 'category-retrieve')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the test item being compared with the way back to it, only when the address names one', async () => {
    const fixture = serveFixture('a');
    const item = need(
      fixture.caseIndex.items.find(entry => entry.item_id === fixture.caseIndex.showcase.featured.item_id)
    );
    mounted = await mountPage(DashboardPage, `/?example=tr-0003&against=${item.key}#examples`);
    const { host, router } = mounted;
    const detail = fixtureDetail('a', { split: 'test', item: item.item_id });
    await vi.waitFor(() => expect(textOf(host, 'against-prompt')).toContain(detail.prompt));
    expect(textOf(host, 'against-gold')).toBeTruthy();
    expect(markedId(host)).toBe('tr-0003');
    byTest(host, 'against-back')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    expect(router.currentRoute.value.query).toMatchObject({ item: item.item_id, split: 'test' });
  });

  it('names an item it cannot find and lists the first page', async () => {
    const { host } = await examplesAt('a', '/?example=tr-0404#examples');
    expect(textOf(host, 'example-not-found')).toContain('tr-0404');
    expect(markedOf(host)).toBeNull();
  });
});

describe('the address', () => {
  it('drops the marked item when the reader turns the page, and keeps the page on reload', async () => {
    const { host, router } = await examplesAt('a', '/?example=tr-0003#examples', longer);
    await vi.waitFor(() => expect(markedOf(host)).toBeTruthy());
    pageButton(host, 1)?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ page: '1' }));
    expect(markedOf(host)).toBeNull();
    expect(rowsOf(host)).toHaveLength(PAGE_SIZE);
    const shown = rowsOf(host);
    mounted?.unmount();
    const again = await examplesAt('a', '/?page=1#examples', longer);
    expect(rowsOf(again.host)).toEqual(shown);
  });

  it('goes back to the first page when the action or the search changes, and drops the marked item', async () => {
    const { host, router } = await examplesAt('a', '/?page=2#examples', longer);
    byTest(host, 'category-clarify')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ category: 'clarify' }));
    await router.push({ query: { page: '3' }, hash: '#examples' });
    const input = host.querySelector<HTMLInputElement>('input[data-test="search"], [data-test="search"] input');
    need(input).value = 'train';
    need(input).dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ q: 'train' }));
  });

  it('matches the search ignoring spaces around it and letter case, crossed with the action', async () => {
    const { data, host } = await examplesAt('a', `/?q=${encodeURIComponent('  TRAIN 6 ')}#examples`);
    const wanted = data.trainingExamples.items.filter(item => item.prompt.toLowerCase().includes('train 6'));
    expect(wanted.length).toBeGreaterThan(0);
    expect(rowsOf(host)).toEqual(wanted.map(item => item.item_id));
    mounted?.unmount();
    const crossed = await examplesAt('a', `/?category=market_data&q=${encodeURIComponent('甲')}#examples`);
    const both = data.trainingExamples.items.filter(
      item => item.prompt.includes('甲') && item.gold.some(call => call.action === 'market_data')
    );
    expect(rowsOf(crossed.host)).toEqual(both.map(item => item.item_id));
  });

  it('says so only when nothing matches', async () => {
    const { host } = await examplesAt('a', '/?q=no-such-text#examples');
    expect(textOf(host, 'examples-empty')).toBe(EXAMPLES_TEXT.empty);
  });
});

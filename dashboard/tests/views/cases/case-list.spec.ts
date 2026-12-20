import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/service/api/data';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { documentsOf, fixtureData, type FixtureData, type Variant } from '../../helpers/fixtures';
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

/** Mounts the test library at an address, counting requests from here on, and waits for the case list. */
async function listOf(variant: Variant, query = '', edit?: (data: FixtureData) => void) {
  mounted?.unmount();
  vi.clearAllMocks();
  const data = serveFixture(variant, edit);
  mounted = await mountPage(DashboardPage, `/${query}#tests`);
  const { host, router } = mounted;
  await vi.waitFor(() => expect(byTest(host, 'case-statuses')).not.toBeNull());
  const list = byTest(host, 'case-list');
  if (!list) {
    throw new Error('no case list');
  }
  return { data, host, router, list };
}

/** An element the test needs; a missing one fails the test here. */
function need<T>(element: T | null | undefined): T {
  if (!element) {
    throw new Error('element not found');
  }
  return element;
}

/** The fixture's first subset. */
const subsetIn = (data: FixtureData) => need(data.caseIndex.subsets[0]);

const shownIds = (list: HTMLElement) =>
  [...list.querySelectorAll('[data-test^="case-row-"]')].map(row =>
    String(row.getAttribute('data-test')).replace('case-row-', '')
  );

/** The items a comparison holds at a seed with a status, from the fixture's index. */
const idsWith = (data: FixtureData, comparison: string, seed: number | null, status?: string) =>
  data.caseIndex.items
    .filter(item =>
      item.comparisons.some(
        row => row.comparison === comparison && row.seed === seed && (status === undefined || row.status === status)
      )
    )
    .map(item => item.item_id);

describe('the case list', () => {
  it('reads the index once, filters without reading any item, and reads one item once it is picked', async () => {
    const { data, list, router } = await listOf('a');
    expect(api.getCaseIndex).toHaveBeenCalledTimes(1);
    expect(api.getCaseDetail).not.toHaveBeenCalled();
    byTest(list, 'case-status-all')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query.status).toBe('all'));
    await router.push({ query: { ...router.currentRoute.value.query, gold: 'clarify' }, hash: '#tests' });
    await vi.waitFor(() => expect(byTest(list, 'filter-note')?.textContent).toContain('標準動作'));
    expect(api.getCaseDetail).not.toHaveBeenCalled();
    const first = shownIds(list)[0];
    byTest(list, `case-row-${first}`)?.click();
    await vi.waitFor(() => expect(byTest(document.body, 'case-preview-item')?.textContent).toBe(first));
    await vi.waitFor(() => expect(byTest(document.body, 'scoring-prompt')).not.toBeNull());
    expect(api.getCaseDetail).toHaveBeenCalledTimes(1);
    expect(api.getCaseIndex).toHaveBeenCalledTimes(1);
    expect(data.caseIndex.items.find(item => item.item_id === first)?.gold_actions).toContain('clarify');
  });

  it('lists the items every seed got worse on', async () => {
    const { data } = await listOf('a');
    const { comparison } = data.caseIndex.defaults;
    const everySeed = idsWith(data, comparison, data.caseIndex.defaults.seed).slice(0, 2);
    const { list } = await listOf('a', '?seed=all&status=all', edited => {
      edited.caseIndex.all_seeds_regressed[comparison] = everySeed;
    });
    expect(shownIds(list).sort()).toEqual([...everySeed].sort());
    expect(byTest(list, 'filter-note')?.textContent).toContain('三個版本都退化');
  });

  it("shows a subset's two columns and the item picked from it", async () => {
    const subset = subsetIn(fixtureData('a'));
    const query = `?cmp=${subset.comparison}&split=${subset.split}&subset=${subset.id}&status=all`;
    const { data, list, router } = await listOf('a', query);
    const table = need(byTest(list, 'subset-table'));
    expect(table.querySelectorAll('[data-test="subset-column"]')).toHaveLength(2);
    expect(refCount(table)).toBe(subset.seeds.length * 4);
    expect(wrongRefs(table, documentsOf('a', data))).toEqual([]);
    expect(shownIds(list).sort()).toEqual([...subset.items].sort());
    const picked = subset.items.at(-1);
    need(byTest(list, `case-row-${picked}`)).click();
    await vi.waitFor(() => expect(router.currentRoute.value.query.item).toBe(picked));
    await vi.waitFor(() => expect(need(byTest(document.body, 'case-preview-item')).textContent).toBe(picked));
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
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

/** Mounts the analysis screen at an address and waits for both matrices and the case list. */
async function matricesOf(variant: Variant, query = '', edit?: (data: FixtureData) => void) {
  const data = serveFixture(variant, edit);
  mounted = await mountPage(DashboardPage, `/${query}#analysis`);
  const { host, router } = mounted;
  await vi.waitFor(() => {
    expect(byTest(host, 'confusion')?.querySelectorAll('[data-test="matrix"]').length).toBe(2);
    expect(byTest(host, 'case-statuses')).not.toBeNull();
  });
  const section = byTest(host, 'section-confusion');
  if (!section) {
    throw new Error('no confusion section');
  }
  return { data, host, router, section };
}

/** An element the test needs; a missing one fails the test here. */
function need<T>(element: T | null | undefined): T {
  if (!element) {
    throw new Error('element not found');
  }
  return element;
}

/** The case list's item ids, sorted. */
const rowIds = (list: HTMLElement) =>
  [...list.querySelectorAll('[data-test^="case-row-"]')]
    .map(row => String(row.getAttribute('data-test')).replace('case-row-', ''))
    .sort();

/** A run's matrix on the page. */
const drawnMatrix = (section: HTMLElement, run: string) =>
  section.querySelector<HTMLElement>(`[data-test="matrix"][data-run="${run}"]`);

/** A run's matrix in the export. */
const matrixIn = (data: FixtureData, run: string) => {
  const matrix = data.confusion.matrices.find(candidate => candidate.run === run);
  if (!matrix) {
    throw new Error(`fixture has no matrix for ${run}`);
  }
  return matrix;
};

/** The first off-diagonal cell of a run's matrix with decisions in it. */
const wrongCellOf = (data: FixtureData, run: string) => {
  const cell = matrixIn(data, run).cells.find(candidate => candidate.decisions && candidate.row !== candidate.column);
  if (!cell) {
    throw new Error(`fixture has no wrong decision for ${run}`);
  }
  return cell;
};

describe('the decision matrices', () => {
  it.each(['a', 'b'] as const)('shows every count of fixture %s from its own files', async variant => {
    const { data, section } = await matricesOf(variant);
    expect(refCount(section)).toBeGreaterThan(0);
    expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
    const other = variant === 'a' ? 'b' : 'a';
    expect(wrongRefs(section, documentsOf(other, fixtureData(other)))).not.toEqual([]);
  });

  it("lists a cell's items in the cases, on the pair of runs in view, without the default status", async () => {
    const { data, host, router, section } = await matricesOf('a');
    const run = data.confusion.default_left;
    const cell = wrongCellOf(data, run);
    const button = need(
      drawnMatrix(section, run)?.querySelector<HTMLElement>(`[data-test="cell-${cell.row}-${cell.column}"]`)
    );
    expect(button.getAttribute('aria-label')).toContain(`${cell.items.length} 題`);
    button.click();
    await vi.waitFor(() => expect(router.currentRoute.value.query.cell).toBe(`${run}~${cell.row}~${cell.column}`));
    const pair = data.caseIndex.items
      .flatMap(item => item.comparisons)
      .find(row => row.baseline_run === run && row.candidate_run === data.confusion.default_right);
    expect(router.currentRoute.value.query).toMatchObject({
      status: 'all',
      cmp: pair?.comparison,
      seed: String(pair?.seed)
    });
    const list = need(byTest(host, 'case-list'));
    await vi.waitFor(() => expect(rowIds(list)).toEqual([...cell.items].sort()));
    expect(need(byTest(list, 'case-status-all')).getAttribute('aria-pressed')).toBe('true');
    expect(need(byTest(list, 'filter-note')).textContent).toContain('矩陣格');
    expect(need(byTest(section, 'matrix-picked')).textContent).toContain(`${cell.items.length} 題`);
  });
});

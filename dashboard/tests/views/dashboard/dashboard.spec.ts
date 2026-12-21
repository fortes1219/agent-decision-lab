import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIRST_SCREEN_SCORE_ID, MODEL_NAME_FIELD, SCREEN_LABELS, SCREEN_TITLE_ID, type Screen } from '@/constants';
import { getExperiments, getManifest } from '@/service/api/data';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { byTest, mountPage } from '../../helpers/mount';
import { refCount } from '../../helpers/refs';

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

/** The screens built so far, in menu order; each card that builds one adds it here. */
const BUILT: Screen[] = ['playground', 'overview', 'examples', 'tests', 'cases', 'results', 'analysis'];

const contractError = { source: 'contract', message: 'response did not match contract' };

let mounted: Awaited<ReturnType<typeof mountPage>> | undefined;

afterEach(() => {
  mounted?.unmount();
  window.scrollTo({ top: 0 });
});

/** The sections on the page, by id. */
const sectionsOn = (host: HTMLElement) =>
  [...host.querySelectorAll('section[data-test^="section-"]')].map(section => section.id.replace('section-', ''));

/** The trimmed text of each element by its `data-test`; empty where there is none. */
const textsOf = (root: ParentNode, tests: string[]) => tests.map(test => byTest(root, test)?.textContent?.trim() ?? '');

/** The top menu's entry for a screen. */
const menuEntry = (host: HTMLElement, screen: Screen) =>
  [...(byTest(host, 'screen-menu')?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
    entry => entry.textContent?.trim() === SCREEN_LABELS[screen]
  );

describe('one screen at a time', () => {
  it('lists only the built screens in the menu, in order', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage);
    const menu = byTest(mounted.host, 'screen-menu')?.textContent ?? '';
    const listed = BUILT.filter(screen => menu.includes(SCREEN_LABELS[screen]));
    expect(listed).toEqual(BUILT);
    const positions = BUILT.map(screen => menu.indexOf(SCREEN_LABELS[screen]));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it.each([
    ['/', ['overview']],
    ['/#cases', ['cases']],
    ['/#results', ['grid']],
    ['/#tests', ['caselist']],
    ['/#analysis', ['ablation', 'confusion', 'training', 'resources', 'config']],
    ['/#playground', ['playground']],
    ['/#examples', ['examples']],
    ['/#nothing', ['overview']]
  ])('at %s shows only %j', async (path, sections) => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage, path);
    await vi.waitFor(() => expect(sectionsOn(mounted?.host ?? document.body)).toEqual(sections));
    expect(byTest(mounted.host, 'screen-title')?.textContent?.trim()).not.toBe('');
  });

  // Where a new screen lands is the router's scroll to the screen's element; happy-dom lays nothing
  // out, so the screenshots measure it.
  it('opens a screen from the menu with the focus on its heading, keeping the selection', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage, '/?metric=macro_f1');
    const { host, router } = mounted;
    menuEntry(host, 'results')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#results'));
    expect(router.currentRoute.value.query).toEqual({ metric: 'macro_f1' });
    await vi.waitFor(() => expect(document.activeElement?.id).toBe(SCREEN_TITLE_ID));
    expect(document.activeElement?.textContent?.trim()).toBe(SCREEN_LABELS.results);
    expect(sectionsOn(host)).toEqual(['grid']);
  });

  it('opens the screen a section is on when a link names the section', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage);
    const { host, router } = mounted;
    await vi.waitFor(() => expect(byTest(host, 'to-results')).toBeTruthy());
    byTest(host, 'to-results')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#results'));
    await vi.waitFor(() => expect(sectionsOn(host)).toEqual(['grid']));
  });

  it('comes back from the scoring to the same place on the guide, with the focus on the button that left', async () => {
    serveFixture('a');
    mounted = await mountPage(DashboardPage);
    const { host, router } = mounted;
    const button = () => host.querySelector<HTMLElement>(`#${FIRST_SCREEN_SCORE_ID}`);
    await vi.waitFor(() => expect(button()).toBeTruthy());
    window.scrollTo({ top: 240 });
    button()?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe('#cases'));
    await vi.waitFor(() => expect(document.activeElement?.id).toBe(SCREEN_TITLE_ID));
    await vi.waitFor(() => expect(byTest(host, 'back-to-overview')).toBeTruthy());
    byTest(host, 'back-to-overview')?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.hash).toBe(''));
    await vi.waitFor(() => expect(document.activeElement).toBe(button()));
    expect(window.scrollY).toBe(240);
  });
});

describe('the top bar', () => {
  it.each(['a', 'b'] as const)(
    'shows the model and the result version of fixture %s, with the commit and test hash behind it',
    async variant => {
      const { manifest, runs } = serveFixture(variant);
      mounted = await mountPage(DashboardPage);
      const host = mounted.host;
      await vi.waitFor(() => expect(byTest(host, 'result-model')).not.toBeNull());
      const models = [...new Set(runs.runs.map(run => run.fields[MODEL_NAME_FIELD]).filter(Boolean))];
      expect(textsOf(host, ['result-model', 'result-version-toggle', 'result-test-sha256'])).toEqual([
        models.join(),
        expect.stringContaining(manifest.exporter_commit.slice(0, 7)),
        ''
      ]);
      byTest(host, 'result-version-toggle')?.click();
      await vi.waitFor(() => expect(byTest(document.body, 'result-version-detail')).not.toBeNull());
      const test = manifest.datasets.find(dataset => dataset.split === 'test');
      expect(textsOf(document.body, ['result-test-sha256'])).toEqual([test?.sha256]);
      expect(byTest(document.body, 'result-commit')?.getAttribute('href')).toBe(
        `${manifest.repository}/tree/${manifest.exporter_commit}`
      );
    }
  );

  it.each([
    ['one model in every run', ['Org/Model-A', 'Org/Model-A'], 'Org/Model-A'],
    ['two models', ['Org/Model-A', 'Org/Model-B'], undefined]
  ])('names the model from runs.json: %s', async (_, names, shown) => {
    serveFixture('a', copy =>
      copy.runs.runs.forEach((run, index) =>
        Object.assign(run.fields, { [MODEL_NAME_FIELD]: names[index % names.length] })
      )
    );
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'result-version')).not.toBeNull());
    await vi.waitFor(() => expect(byTest(host, 'result-model')?.textContent).toBe(shown));
  });

  it('shows a contract error instead of the version when the manifest does not match', async () => {
    serveFixture('a');
    vi.mocked(getManifest).mockRejectedValue(contractError);
    mounted = await mountPage(DashboardPage);
    const host = mounted.host;
    await vi.waitFor(() => expect(byTest(host, 'load-error')).not.toBeNull());
    expect(byTest(host, 'load-error')?.textContent).toContain('格式不符');
    expect(byTest(host, 'result-version')).toBeNull();
  });
});

describe('a screen whose file does not match', () => {
  it('shows its error and no number, and the other screens stay readable', async () => {
    serveFixture('a');
    vi.mocked(getExperiments).mockRejectedValue(contractError);
    mounted = await mountPage(DashboardPage, '/#results');
    const { host, router } = mounted;
    const grid = () => byTest(host, 'section-grid');
    await vi.waitFor(() => expect(grid()?.querySelector('[data-test="load-error"]')).toBeTruthy());
    expect(refCount(grid() ?? host)).toBe(0);
    await router.push({ hash: '' });
    await vi.waitFor(() => expect(byTest(host, 'guide-exam')).not.toBeNull());
    const overview = byTest(host, 'section-overview');
    expect(overview && refCount(overview)).toBeGreaterThan(0);
    await router.push({ hash: '#analysis' });
    await vi.waitFor(() => expect(host.querySelector('[data-test^="finding-"]')).not.toBeNull());
  });
});

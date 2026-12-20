import { afterEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/views/dashboard/DashboardPage.vue';
import { serveFixture } from '../../helpers/api';
import { documentsOf, fixtureData } from '../../helpers/fixtures';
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

const SECTIONS = ['section-training', 'section-resources', 'section-config'];

/** A section the test needs; a missing one fails the test here. */
function sectionOf(host: HTMLElement, id: string): HTMLElement {
  const section = byTest(host, id);
  if (!section) {
    throw new Error(`no ${id}`);
  }
  return section;
}

describe('the training, resources and settings sections', () => {
  it.each(['a', 'b'] as const)('show every number of fixture %s from its own files', async variant => {
    const data = serveFixture(variant);
    mounted = await mountPage(DashboardPage, '/#analysis');
    const { host } = mounted;
    await vi.waitFor(() => SECTIONS.forEach(id => expect(refCount(sectionOf(host, id))).toBeGreaterThan(0)));
    const other = variant === 'a' ? 'b' : 'a';
    SECTIONS.forEach(id => {
      const section = sectionOf(host, id);
      expect(wrongRefs(section, documentsOf(variant, data))).toEqual([]);
      expect(wrongRefs(section, documentsOf(other, fixtureData(other))), id).not.toEqual([]);
    });
  });
});

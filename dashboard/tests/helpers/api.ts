import { vi } from 'vitest';
import * as api from '@/service/api/data';
import { fixtureData, fixtureDetail, type FixtureData, type Variant } from './fixtures';

/**
 * Makes the mocked api layer hand out one synthetic export; `edit` may change a copy first, to test
 * a value that is missing or an interval that touches zero. Item details are read from the same
 * export when the page asks for one. The spec file mocks `@/service/api/data` with these thirteen readers.
 */
export function serveFixture(variant: Variant, edit: (data: FixtureData) => void = () => undefined): FixtureData {
  const data = structuredClone(fixtureData(variant));
  edit(data);
  vi.mocked(api.getManifest).mockResolvedValue(data.manifest);
  vi.mocked(api.getFindings).mockResolvedValue(data.findings);
  vi.mocked(api.getExperiments).mockResolvedValue(data.experiments);
  vi.mocked(api.getFormatErrors).mockResolvedValue(data.formatErrors);
  vi.mocked(api.getRuns).mockResolvedValue(data.runs);
  vi.mocked(api.getCaseIndex).mockResolvedValue(data.caseIndex);
  vi.mocked(api.getConfusion).mockResolvedValue(data.confusion);
  vi.mocked(api.getGuide).mockResolvedValue(data.guide);
  vi.mocked(api.getTrainingExamples).mockResolvedValue(data.trainingExamples);
  vi.mocked(api.getTraining).mockResolvedValue(data.training);
  vi.mocked(api.getResources).mockResolvedValue(data.resources);
  vi.mocked(api.getTrace).mockRejectedValue(new Error('no recorded runs in the fixtures'));
  vi.mocked(api.getCaseDetail).mockImplementation(async input => fixtureDetail(variant, input));
  return data;
}

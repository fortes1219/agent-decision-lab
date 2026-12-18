import { vi } from 'vitest';
import * as api from '@/service/api/data';
import { fixtureData, type FixtureData, type Variant } from './fixtures';

/**
 * Makes the mocked api layer hand out one synthetic export; `edit` may change a copy first, to test
 * a value that is missing or an interval that touches zero. The spec file mocks `@/service/api/data` with those five readers.
 */
export function serveFixture(variant: Variant, edit: (data: FixtureData) => void = () => undefined): FixtureData {
  const data = structuredClone(fixtureData(variant));
  edit(data);
  vi.mocked(api.getManifest).mockResolvedValue(data.manifest);
  vi.mocked(api.getFindings).mockResolvedValue(data.findings);
  vi.mocked(api.getExperiments).mockResolvedValue(data.experiments);
  vi.mocked(api.getFormatErrors).mockResolvedValue(data.formatErrors);
  vi.mocked(api.getRuns).mockResolvedValue(data.runs);
  return data;
}

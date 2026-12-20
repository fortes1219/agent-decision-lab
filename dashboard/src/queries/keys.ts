import type { CaseDetailInput } from '@/service/api/data';

/** TanStack Query key factory for the exported files. */
export const dataKeys = {
  all: ['data'] as const,
  manifest: () => [...dataKeys.all, 'manifest'] as const,
  findings: () => [...dataKeys.all, 'findings'] as const,
  experiments: () => [...dataKeys.all, 'experiments'] as const,
  formatErrors: () => [...dataKeys.all, 'format-errors'] as const,
  runs: () => [...dataKeys.all, 'runs'] as const,
  caseIndex: () => [...dataKeys.all, 'case-index'] as const,
  confusion: () => [...dataKeys.all, 'confusion'] as const,
  training: () => [...dataKeys.all, 'training'] as const,
  resources: () => [...dataKeys.all, 'resources'] as const,
  trace: (trace: string) => [...dataKeys.all, 'trace', trace] as const,
  guide: () => [...dataKeys.all, 'guide'] as const,
  trainingExamples: () => [...dataKeys.all, 'training-examples'] as const,
  /** One item's detail, by the dataset version, split and id, so two versions never share an entry. */
  caseDetail: (datasetSha256: string, input: CaseDetailInput) =>
    [...dataKeys.all, 'case-detail', datasetSha256, input.split, input.item] as const
};

/** TanStack Query keys for the gateway. */
export const liveKeys = {
  session: () => ['live', 'session'] as const
};

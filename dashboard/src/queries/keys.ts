/** TanStack Query key factory for the exported files. */
export const dataKeys = {
  all: ['data'] as const,
  manifest: () => [...dataKeys.all, 'manifest'] as const,
  findings: () => [...dataKeys.all, 'findings'] as const,
  experiments: () => [...dataKeys.all, 'experiments'] as const,
  formatErrors: () => [...dataKeys.all, 'format-errors'] as const,
  runs: () => [...dataKeys.all, 'runs'] as const
};

/** TanStack Query key factory for the exported files. */
export const dataKeys = {
  all: ['data'] as const,
  manifest: () => [...dataKeys.all, 'manifest'] as const
};

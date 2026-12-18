import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getExperiments, type Experiments } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Every cell, comparison and ablation of the grid and the ablation table. */
export function useExperimentsQuery() {
  return useQuery<Experiments, AppError>({
    queryKey: dataKeys.experiments(),
    queryFn: ({ signal }) => getExperiments(signal)
  });
}

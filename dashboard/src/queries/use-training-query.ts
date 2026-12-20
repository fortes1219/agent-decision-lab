import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getTraining, type Training } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Every training run's curves and checkpoint choice, one tab per training version. */
export function useTrainingQuery() {
  return useQuery<Training, AppError>({
    queryKey: dataKeys.training(),
    queryFn: ({ signal }) => getTraining(signal)
  });
}

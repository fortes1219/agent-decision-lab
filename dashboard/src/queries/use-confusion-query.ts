import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getConfusion, type Confusion } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Every run's decision matrix, and the two runs shown first. */
export function useConfusionQuery() {
  return useQuery<Confusion, AppError>({
    queryKey: dataKeys.confusion(),
    queryFn: ({ signal }) => getConfusion(signal)
  });
}

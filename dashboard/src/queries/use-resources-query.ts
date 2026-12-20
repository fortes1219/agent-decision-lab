import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getResources, type Resources } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Training memory, single-request speed on the CPU and whole-split batch times. */
export function useResourcesQuery() {
  return useQuery<Resources, AppError>({
    queryKey: dataKeys.resources(),
    queryFn: ({ signal }) => getResources(signal)
  });
}

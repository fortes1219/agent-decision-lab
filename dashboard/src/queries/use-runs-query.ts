import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getRuns, type Runs } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Every run's settings, the data splits and how to reproduce them. */
export function useRunsQuery() {
  return useQuery<Runs, AppError>({
    queryKey: dataKeys.runs(),
    queryFn: ({ signal }) => getRuns(signal)
  });
}

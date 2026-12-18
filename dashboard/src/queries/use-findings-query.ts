import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getFindings, type Findings } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** The summary's findings, every number a reference into the other files. */
export function useFindingsQuery() {
  return useQuery<Findings, AppError>({
    queryKey: dataKeys.findings(),
    queryFn: ({ signal }) => getFindings(signal)
  });
}

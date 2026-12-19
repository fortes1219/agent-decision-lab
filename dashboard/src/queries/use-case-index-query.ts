import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getCaseIndex, type CaseIndex } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** Every item's outcome per run and per comparison, and the first screen's preselection. */
export function useCaseIndexQuery() {
  return useQuery<CaseIndex, AppError>({
    queryKey: dataKeys.caseIndex(),
    queryFn: ({ signal }) => getCaseIndex(signal)
  });
}

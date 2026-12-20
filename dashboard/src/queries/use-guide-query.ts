import { useQuery } from '@tanstack/vue-query';
import { dataKeys } from '@/queries/keys';
import { getGuide, type Guide } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** The guide's training item and note, the versions' names, the shortcuts and the examples by action. */
export function useGuideQuery() {
  return useQuery<Guide, AppError>({
    queryKey: dataKeys.guide(),
    queryFn: ({ signal }) => getGuide(signal)
  });
}

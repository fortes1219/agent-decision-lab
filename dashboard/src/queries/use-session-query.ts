import { useQuery } from '@tanstack/vue-query';
import { liveKeys } from '@/queries/keys';
import { getSession, type Session } from '@/service/api/live';
import type { AppError } from '@/service/error';

/** The reader's standing with the gateway, asked once; a failure means the service is offline. */
export function useSessionQuery() {
  return useQuery<Session, AppError>({
    queryKey: liveKeys.session(),
    queryFn: ({ signal }) => getSession(signal),
    retry: false
  });
}

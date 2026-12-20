import { useQuery } from '@tanstack/vue-query';
import { computed, type Ref } from 'vue';
import { dataKeys } from '@/queries/keys';
import { getTrace, type Trace } from '@/service/api/data';
import type { AppError } from '@/service/error';

/** One recorded agent run, read once it is chosen. */
export function useTraceQuery(trace: Ref<string | undefined>) {
  return useQuery<Trace, AppError>({
    queryKey: computed(() => dataKeys.trace(trace.value ?? '')),
    queryFn: ({ signal }) => getTrace({ trace: trace.value ?? '' }, signal),
    enabled: computed(() => trace.value !== undefined)
  });
}

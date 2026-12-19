import { computed, type Ref } from 'vue';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import type { IndexItem } from '@/service/api/data';
import { decisionOf } from './decision';

/** One item's two decisions at a seed, with its detail's loading error and a way to retry it. */
export function useDecision(
  item: Ref<IndexItem | undefined>,
  comparison: Ref<string | undefined>,
  seed: Ref<number | null>
) {
  const experiments = useExperimentsQuery();
  const detail = useCaseDetailQuery(item);
  return {
    decision: computed(() => {
      const data = experiments.data.value;
      return data && item.value && comparison.value !== undefined
        ? decisionOf(data, comparison.value, item.value, seed.value, detail.data.value)
        : undefined;
    }),
    error: computed(() => detail.error.value),
    retry: () => detail.refetch()
  };
}

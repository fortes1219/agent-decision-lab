import { useQuery } from '@tanstack/vue-query';
import { computed, type Ref } from 'vue';
import { dataKeys } from '@/queries/keys';
import { getCaseDetail, type CaseDetail, type IndexItem } from '@/service/api/data';
import type { AppError } from '@/service/error';

/**
 * One item's detail, read only once an item is chosen. The key holds the item, so a reply for an
 * item no longer chosen is never shown for the one that is.
 */
export function useCaseDetailQuery(item: Ref<IndexItem | undefined>) {
  const input = computed(() => item.value && { split: item.value.split, item: item.value.item_id });
  return useQuery<CaseDetail, AppError>({
    queryKey: computed(() =>
      item.value && input.value ? dataKeys.caseDetail(item.value.dataset_sha256, input.value) : dataKeys.all
    ),
    queryFn: ({ signal }) => (input.value ? getCaseDetail(input.value, signal) : Promise.reject(noItem)),
    enabled: computed(() => input.value !== undefined)
  });
}

const noItem: AppError = { source: 'input', message: 'no item chosen' };

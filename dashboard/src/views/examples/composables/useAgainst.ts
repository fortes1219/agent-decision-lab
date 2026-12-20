import { computed, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { sentencesOf } from '@/composables/decision';
import { restore, useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';

/**
 * The test item the reader is comparing against (spec 4.10, item 4), named in the address by its
 * index key: its question and gold answer once its detail is read, and the way back to it.
 */
export function useAgainst() {
  const index = useCaseIndexQuery();
  const { selection, show } = useSelection();
  const { take } = useReturnPoint();
  const router = useRouter();
  const item = computed(() => index.data.value?.items.find(candidate => candidate.key === selection.value.against));
  const detail = useCaseDetailQuery(item);

  return {
    /** No test item named, or the named one read, failed or not in the index: the bar above will not grow. */
    settled: computed(
      () =>
        selection.value.against === undefined ||
        Boolean(detail.data.value || detail.error.value) ||
        Boolean(index.data.value && !item.value)
    ),
    against: computed(() => {
      const [shown, read] = [item.value, detail.data.value];
      return shown && { itemId: shown.item_id, prompt: read?.prompt, gold: read && sentencesOf(read.gold) };
    }),
    /** Back to where the reader left, or to that item's scoring when the screen was opened from a link. */
    back: async () => {
      const point = take();
      const scoring = { split: item.value?.split, item: item.value?.item_id };
      await (point ? router.push(point.location) : show('cases', scoring));
      await nextTick();
      return point && restore(point);
    }
  };
}

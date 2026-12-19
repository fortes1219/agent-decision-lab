import { computed, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { FIRST_SCREEN_SCORE_ID } from '@/constants';
import { restore, useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import type { Selection } from '@/service/schema/selection';
import { SCORING_TEXT } from '../constants';
import { filtersOf, scoringOf, targetOf } from './scoring';

const focusFirstScreen = () => document.getElementById(FIRST_SCREEN_SCORE_ID)?.focus({ preventScroll: true });

/**
 * The scoring of one item (spec 4.7, 逐題評分): the item, comparison and seed come from the address;
 * switching the seed keeps the item. The way back returns to the place the reader left.
 */
export function useCaseScoring() {
  const index = useCaseIndexQuery();
  const experiments = useExperimentsQuery();
  const { selection, select, show } = useSelection();
  const router = useRouter();
  const { take } = useReturnPoint();

  const target = computed(() => index.data.value && targetOf(index.data.value, selection.value));
  const item = computed(() => target.value?.item);
  const detail = useCaseDetailQuery(item);
  const scoring = computed(() => {
    const data = experiments.data.value;
    const shown = target.value;
    return data && shown?.item
      ? scoringOf(data, shown.comparison, shown.item, shown.seed, detail.data.value)
      : undefined;
  });

  /** The comparison, split, item and seed go into the address, so the choice is the one shown. */
  const choose = (patch: Selection) =>
    target.value &&
    select({
      cmp: target.value.comparison,
      split: item.value?.split,
      item: target.value.itemId,
      seed: target.value.seed ?? undefined,
      ...patch
    });

  return {
    error: computed(() => index.error.value ?? experiments.error.value),
    scoring,
    detailError: computed(() => detail.error.value),
    retry: () => detail.refetch(),
    itemId: computed(() => target.value?.itemId),
    seed: computed(() => target.value?.seed ?? null),
    seeds: computed(() => target.value?.seeds ?? []),
    groups: computed(() => target.value?.groups ?? []),
    filters: computed(() => filtersOf(selection.value)),
    matching: computed(() => target.value?.matching.length),
    empty: computed(() => Boolean(target.value && !target.value.itemId)),
    notFound: computed(() =>
      target.value?.itemId && !target.value.item ? SCORING_TEXT.notFound(target.value.itemId) : undefined
    ),
    setItem: (id: string) => choose({ item: id }),
    setSeed: (value: number) => choose({ seed: value }),
    /** Drops the filters and keeps the item and seed in view. */
    clear: () => choose({ status: undefined, subset: undefined }),
    /** Back to where the reader left, or to the first screen when the scoring was opened from a link. */
    back: async () => {
      const point = take();
      await (point ? router.push(point.location) : show('overview'));
      await nextTick();
      const comeBack = point ? () => restore(point) : focusFirstScreen;
      comeBack();
    }
  };
}

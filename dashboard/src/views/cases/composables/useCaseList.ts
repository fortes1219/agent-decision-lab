import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import { ActionSchema, ErrorTagSchema, KindSchema, type Status } from '@/service/schema/common';
import type { Selection } from '@/service/schema/selection';
import { caseListOf } from './caseList';
import { NO_FILTERS } from './filters';
import { scoringOf } from './scoring';

/** Each filter menu's value read back; "any" and anything unknown leave the filter out. */
const FILTER_PATCHES = {
  tag: (value: unknown): Selection => ({ tag: ErrorTagSchema.safeParse(value).data }),
  gold: (value: unknown): Selection => ({ gold: ActionSchema.safeParse(value).data }),
  kind: (value: unknown): Selection => ({ kind: KindSchema.safeParse(value).data })
};
export type FilterMenuKey = keyof typeof FILTER_PATCHES;

/** The seed menu's value read back: a training seed, or the items every seed got worse on. */
const seedPatchOf = (value: unknown): Selection => ({ seed: value === 'all' ? 'all' : Number(value) });

/**
 * The case list (spec 4.7): its counts and rows come from the index alone; an item's detail is read
 * only once the reader picks it, and shown beside the list.
 */
export function useCaseList() {
  const index = useCaseIndexQuery();
  const experiments = useExperimentsQuery();
  const { selection, select, show } = useSelection();
  const router = useRouter();
  const { leave } = useReturnPoint();

  const list = computed(() => {
    const data = index.data.value;
    const names = experiments.data.value;
    return data && names ? caseListOf(data, names, selection.value) : undefined;
  });
  const item = computed(() => list.value?.selected?.item);
  const detail = useCaseDetailQuery(item);
  const preview = computed(() => {
    const shown = list.value;
    const names = experiments.data.value;
    return names && shown?.selected
      ? scoringOf(names, shown.comparison, shown.selected.item, shown.seed, detail.data.value)
      : undefined;
  });

  /** A filter change drops the item shown, whose row it may filter away. */
  const filter = (patch: Selection) => select({ item: undefined, ...patch });

  return {
    error: computed(() => index.error.value ?? experiments.error.value),
    list,
    preview,
    detailError: computed(() => detail.error.value),
    retry: () => detail.refetch(),
    /** Another comparison fixes its own test set; its seeds and subsets are its own. */
    setComparison: (id: unknown) => {
      const comparison = experiments.data.value?.comparisons.find(candidate => candidate.id === id);
      return comparison && filter({ cmp: comparison.id, split: comparison.split, seed: undefined, subset: undefined });
    },
    setSeed: (value: unknown) => filter(seedPatchOf(value)),
    setFilter: (key: FilterMenuKey, value: unknown) => filter(FILTER_PATCHES[key](value)),
    setStatus: (status: Status | 'all') => filter({ status }),
    choose: (id: string) => select({ item: id }),
    /** Every filter dropped, the default status too, on the comparison and seed in view. */
    clear: () => filter({ ...NO_FILTERS, status: 'all', seed: list.value?.seed ?? undefined }),
    /** The item's whole scoring, with the same comparison, seed and filters; the way back returns here. */
    open: (button: HTMLElement) => {
      const shown = list.value;
      const picked = shown?.selected;
      if (!shown || !picked) {
        return;
      }
      const { status, subset, tag, gold, kind, cell } = shown.chosen;
      leave(router.currentRoute.value.fullPath, button);
      show('cases', {
        cmp: shown.comparison,
        split: picked.item.split,
        seed: shown.seed ?? undefined,
        item: picked.item.item_id,
        status,
        subset,
        tag,
        gold,
        kind,
        cell
      });
    }
  };
}

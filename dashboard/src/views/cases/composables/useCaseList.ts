import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import { useGuideQuery } from '@/queries/use-guide-query';
import type { IndexItem } from '@/service/api/data';
import { ActionSchema, ErrorTagSchema, KindSchema, type Status } from '@/service/schema/common';
import { OutcomeSchema, type Selection } from '@/service/schema/selection';
import { caseListOf, type CaseList } from './caseList';
import { ERROR_TAG_LABELS } from '../constants';
import { NO_FILTERS } from './filters';
import { versionsOf } from './answers';
import { scoringOf, type Scoring } from './scoring';

/** Each filter menu's value read back; "any" and anything unknown leave the filter out. */
const FILTER_PATCHES = {
  tag: (value: unknown): Selection => ({ tag: ErrorTagSchema.safeParse(value).data }),
  gold: (value: unknown): Selection => ({ gold: ActionSchema.safeParse(value).data }),
  kind: (value: unknown): Selection => ({ kind: KindSchema.safeParse(value).data }),
  outcome: (value: unknown): Selection => ({ outcome: OutcomeSchema.safeParse(value).data })
};
export type FilterMenuKey = keyof typeof FILTER_PATCHES;

/** The seed menu's value read back: a training seed, or the items every seed got worse on. */
const seedPatchOf = (value: unknown): Selection => ({ seed: value === 'all' ? 'all' : Number(value) });

/** The seeds the list's comparison was run at, from its version menu. */
const seedsOf = (list: CaseList) => list.seeds.flatMap(seed => (seed.value === 'all' ? [] : [Number(seed.value)]));

/** The rows before and after the item shown, in the list's order; none while no row is shown. */
function neighboursOf(rows: CaseList['rows']): { previous?: string; next?: string } {
  const at = rows.findIndex(row => row.current);
  return at < 0 ? {} : { previous: rows[at - 1]?.id, next: rows[at + 1]?.id };
}

/** Each side's error tags for the item shown; a side that got it right has none. */
function tagsOf(item: IndexItem | undefined, scoring: Scoring | undefined) {
  if (!item || !scoring) {
    return [];
  }
  const tagsAt = (run: string) => (item.runs[run]?.tags ?? []).map(tag => ERROR_TAG_LABELS[tag]);
  return scoring.sides.map((side, at) => ({ name: scoring.answers[at]?.name ?? side.id, tags: tagsAt(side.run) }));
}

/**
 * The test library (spec 4.7): its counts and rows come from the index alone; an item's detail is
 * read only once the reader picks it, and shown in the drawer with the items before and after it.
 */
export function useCaseList() {
  const index = useCaseIndexQuery();
  const experiments = useExperimentsQuery();
  const guide = useGuideQuery();
  const { selection, select, show } = useSelection();
  const router = useRouter();
  const { leave } = useReturnPoint();

  const list = computed(() => {
    const data = index.data.value;
    const [names, versions] = [experiments.data.value, guide.data.value];
    return data && names && versions ? caseListOf(data, names, versions, selection.value) : undefined;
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

  const neighbours = computed(() => neighboursOf(list.value?.rows ?? []));
  /** The item's verdict at every version, to switch between them in the drawer. */
  const versions = computed(() => {
    const [shown, names] = [list.value, guide.data.value];
    return shown?.selected && names
      ? versionsOf(names, shown.selected.item, shown.comparison, seedsOf(shown), shown.seed)
      : [];
  });

  const tags = computed(() => tagsOf(list.value?.selected?.item, preview.value));

  /** A filter change drops the item shown, whose row it may filter away. */
  const filter = (patch: Selection) => select({ item: undefined, ...patch });

  return {
    error: computed(() => index.error.value ?? experiments.error.value ?? guide.error.value),
    neighbours,
    versions,
    tags,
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
    close: () => select({ item: undefined }),
    /** Every filter dropped, the default status too, on the comparison and seed in view. */
    clear: () => filter({ ...NO_FILTERS, status: 'all', seed: list.value?.seed ?? undefined }),
    /** The item's whole scoring, with the same comparison, seed and filters; the way back returns here. */
    open: (button: HTMLElement) => {
      const shown = list.value;
      const picked = shown?.selected;
      if (!shown || !picked) {
        return;
      }
      const { status, subset, tag, gold, kind, outcome, cell } = shown.chosen;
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
        outcome,
        cell
      });
    }
  };
}

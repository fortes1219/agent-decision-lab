import { computed } from 'vue';
import { useSelection } from '@/composables/useSelection';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import type { CaseIndex, IndexItem } from '@/service/api/data';
import type { Selection } from '@/service/schema/selection';
import { OVERVIEW_TEXT, SHOWCASE_GROUP, STATUS_ORDER, STATUS_STYLES } from '../constants';
import { rowOf } from './decision';
import { useDecision } from './useDecision';

/** The items of the showcase's split with their row for its comparison at a seed. */
const rowsAt = (index: CaseIndex, seed: number | null) =>
  index.items
    .filter(item => item.split === index.showcase.split)
    .flatMap(item => {
      const row = rowOf(item, index.showcase.comparison, seed);
      return row ? [{ item, status: row.status }] : [];
    });

const optionOf = (item: IndexItem) => ({ label: `${item.item_id} · ${item.summary}`, value: item.item_id });

/**
 * The switcher's groups at a seed: the two showcase items first, so the counterexample is at hand,
 * then every other item by its status.
 */
function groupsOf(index: CaseIndex, seed: number | null) {
  const rows = rowsAt(index, seed);
  const showcaseIds = [index.showcase.featured.item_id, index.showcase.regressed.item_id];
  const showcase = showcaseIds.flatMap(id =>
    rows.filter(row => row.item.item_id === id).map(row => optionOf(row.item))
  );
  const rest = rows.filter(row => !showcaseIds.includes(row.item.item_id));
  const byStatus = STATUS_ORDER.map(status => ({
    label: STATUS_STYLES[status].label,
    options: rest.filter(row => row.status === status).map(row => optionOf(row.item))
  }));
  return [{ label: SHOWCASE_GROUP, options: showcase }, ...byStatus]
    .filter(group => group.options.length)
    .map(group => [{ type: 'label' as const, label: group.label }, ...group.options]);
}

/** The seeds the showcase's comparison was run at, in the order the index lists them. */
const seedsOf = (index: CaseIndex) => [
  ...new Set(
    index.items.flatMap(item =>
      item.comparisons.filter(row => row.comparison === index.showcase.comparison).map(row => row.seed)
    )
  )
];

/**
 * The first screen's item (spec 4.1): the showcase's comparison always; the address's seed and item
 * when the address names that comparison or none, else the preselected item. An item the address
 * names that is not in the comparison at that seed is explained, with the switcher to pick another.
 */
export function useShowcase() {
  const index = useCaseIndexQuery();
  const { selection, select } = useSelection();
  const showcase = computed(() => index.data.value?.showcase);
  const own = computed(() => [undefined, showcase.value?.comparison].includes(selection.value.cmp));
  const seeds = computed(() => (index.data.value ? seedsOf(index.data.value) : []));
  const asked = computed((): Selection => (own.value ? selection.value : {}));

  const seed = computed(() => {
    const wanted = asked.value.seed;
    return typeof wanted === 'number' && seeds.value.includes(wanted)
      ? wanted
      : (showcase.value?.featured.seed ?? null);
  });
  const itemId = computed(() => asked.value.item ?? showcase.value?.featured.item_id);
  const item = computed(
    () => index.data.value && rowsAt(index.data.value, seed.value).find(row => row.item.item_id === itemId.value)?.item
  );
  const comparison = computed(() => showcase.value?.comparison);
  const { decision, error, retry } = useDecision(item, comparison, seed);

  /** The showcase's comparison and split go into the address too, so the choice is the one shown. */
  const choose = (patch: Selection) =>
    showcase.value &&
    select({
      cmp: showcase.value.comparison,
      split: showcase.value.split,
      item: itemId.value,
      seed: seed.value ?? undefined,
      ...patch
    });

  return {
    error: computed(() => index.error.value),
    split: computed(() => showcase.value?.split),
    decision,
    detailError: error,
    retry,
    itemId,
    seed,
    seeds,
    groups: computed(() => (index.data.value ? groupsOf(index.data.value, seed.value) : [])),
    notFound: computed(() =>
      index.data.value && itemId.value && !item.value ? OVERVIEW_TEXT.notFound(itemId.value) : undefined
    ),
    setItem: (id: string) => choose({ item: id }),
    setSeed: (value: number) => choose({ seed: value })
  };
}

/** The regressed item shown under the first screen, at the seed the preselection names. */
export function useRegressedCase() {
  const index = useCaseIndexQuery();
  const showcase = computed(() => index.data.value?.showcase);
  const item = computed(() => {
    const data = index.data.value;
    return data?.items.find(
      candidate => candidate.split === data.showcase.split && candidate.item_id === data.showcase.regressed.item_id
    );
  });
  return useDecision(
    item,
    computed(() => showcase.value?.comparison),
    computed(() => showcase.value?.regressed.seed ?? null)
  );
}

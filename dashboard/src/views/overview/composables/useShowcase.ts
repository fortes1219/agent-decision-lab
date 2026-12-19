import { computed, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { STATUS_STYLES } from '@/constants';
import { rowsAt, seedsOf, switcherGroupsOf } from '@/composables/decision';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import type { CaseIndex } from '@/service/api/data';
import type { Selection } from '@/service/schema/selection';
import { OVERVIEW_TEXT, SHOWCASE_GROUP, STATUS_ORDER } from '../constants';
import type { Decision } from './decision';
import { useDecision } from './useDecision';

/**
 * The switcher's groups at a seed: the two showcase items first, so the counterexample is at hand,
 * then every other item by its status.
 */
function groupsOf(index: CaseIndex, seed: number | null) {
  const rows = rowsAt(index, index.showcase.comparison, seed);
  const showcaseIds = [index.showcase.featured.item_id, index.showcase.regressed.item_id];
  const showcase = showcaseIds.flatMap(id => rows.filter(row => row.item.item_id === id).map(row => row.item));
  const rest = rows.filter(row => !showcaseIds.includes(row.item.item_id));
  const byStatus = STATUS_ORDER.map(status => ({
    label: STATUS_STYLES[status].label,
    items: rest.filter(row => row.row.status === status).map(row => row.item)
  }));
  return switcherGroupsOf([{ label: SHOWCASE_GROUP, items: showcase }, ...byStatus]);
}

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
  const seeds = computed(() =>
    index.data.value ? seedsOf(index.data.value, index.data.value.showcase.comparison) : []
  );
  const asked = computed((): Selection => (own.value ? selection.value : {}));

  const seed = computed(() => {
    const wanted = asked.value.seed;
    return typeof wanted === 'number' && seeds.value.includes(wanted)
      ? wanted
      : (showcase.value?.featured.seed ?? null);
  });
  const itemId = computed(() => asked.value.item ?? showcase.value?.featured.item_id);
  const item = computed(() => {
    const data = index.data.value;
    return (
      data && rowsAt(data, data.showcase.comparison, seed.value).find(row => row.item.item_id === itemId.value)?.item
    );
  });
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

const sameItem = (one: Decision, other?: Decision) => one.itemId === other?.itemId && one.seed === other.seed;

/**
 * The regressed item shown under the first screen, at the seed the preselection names; `repeated`
 * while the first screen already shows that item at that seed, so the page hides it then. It stays
 * on the page while hidden, so its open state and its scoring button are there to come back to.
 */
export function useRegressedCase(shown: Ref<Decision | undefined>) {
  const index = useCaseIndexQuery();
  const showcase = computed(() => index.data.value?.showcase);
  const item = computed(() => {
    const data = index.data.value;
    return data?.items.find(
      candidate => candidate.split === data.showcase.split && candidate.item_id === data.showcase.regressed.item_id
    );
  });
  const { decision, error, retry } = useDecision(
    item,
    computed(() => showcase.value?.comparison),
    computed(() => showcase.value?.regressed.seed ?? null)
  );
  return {
    decision,
    repeated: computed(() => Boolean(decision.value && sameItem(decision.value, shown.value))),
    error,
    retry
  };
}

/**
 * The scoring entry (spec 4.1, item 2): the item's comparison, seed and status go into the address,
 * the scoring opens, and the button and the scroll position are kept for the way back.
 */
export function useScoreEntry() {
  const route = useRoute();
  const { show } = useSelection();
  const { leave } = useReturnPoint();
  return (decision: Decision, button: HTMLElement) => {
    leave({ query: route.query, hash: route.hash }, button);
    return show('cases', {
      cmp: decision.comparison,
      split: decision.split,
      seed: decision.seed ?? undefined,
      status: decision.status,
      item: decision.itemId
    });
  };
}

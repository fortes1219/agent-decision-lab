import { computed, type ComputedRef } from 'vue';
import { useRoute, useRouter, type LocationQuery, type LocationQueryRaw } from 'vue-router';
import { ShownSectionSchema } from '@/constants';
import type { Evidence } from '@/service/api/data';
import type { Section } from '@/service/schema/findings';
import { SELECTION_KEYS, SelectionSchema, type Selection, type SelectionKey } from '@/service/schema/selection';

export interface UseSelection {
  /** The valid part of the address's selection; a key left out means the section's default. */
  selection: ComputedRef<Selection>;
  /** Keys whose value in the address is not a valid value. */
  invalid: ComputedRef<SelectionKey[]>;
  /** Changes some keys and keeps the rest: one history entry, so the back button undoes it. */
  select: (patch: Selection) => Promise<unknown>;
  /** Scrolls to a section and names it in the hash; with a selection, the address holds exactly that selection. */
  show: (section: Section, selection?: Selection) => Promise<void>;
  /** Whether a section is on the page; a link to one that is not stays hidden. */
  canShow: (section: Section) => boolean;
  /** Drops keys from the address without a history entry, to clear an invalid combination. */
  reset: (keys: readonly SelectionKey[]) => Promise<unknown>;
}

function parse(query: LocationQuery) {
  const read = SELECTION_KEYS.filter(key => query[key] !== undefined).map(key => ({
    key,
    result: SelectionSchema.shape[key].safeParse(query[key])
  }));
  const valid = Object.fromEntries(read.filter(({ result }) => result.success).map(({ key }) => [key, query[key]]));
  return {
    // The keys that passed, read once more as a whole so the selection's type comes from the schema.
    selection: SelectionSchema.parse(valid),
    invalid: read.filter(({ result }) => !result.success).map(({ key }) => key)
  };
}

/** The address form of a selection: every value as text, keys left out stay out. */
const queryOf = (selection: Selection): LocationQueryRaw =>
  Object.fromEntries(
    Object.entries(selection).map(([key, value]) => [key, value === undefined ? undefined : String(value)])
  );

/** A field the evidence leaves empty is left out of the selection. */
const given = <T>(value: T | null) => value ?? undefined;

/** The selection that shows a finding's evidence; every-seed regressions are `seed=all`. */
export const selectionOf = (evidence: Evidence): Selection => ({
  cmp: given(evidence.comparison),
  metric: given(evidence.metric),
  split: given(evidence.split),
  seed: evidence.all_seeds_regressed ? 'all' : undefined,
  status: given(evidence.status),
  subset: given(evidence.subset),
  item: undefined
});

export const scrollTo = (section: Section) => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' });

/** The selection the summary, the comparisons and the cases share, kept in the address's query. */
export function useSelection(): UseSelection {
  const route = useRoute();
  const router = useRouter();
  const parsed = computed(() => parse(route.query));

  const withoutKeys = (keys: readonly SelectionKey[]) =>
    Object.fromEntries(Object.entries(route.query).filter(([key]) => !keys.some(dropped => dropped === key)));

  // The hash names the section in view, so a reload or a shared link opens there; changing the
  // selection keeps it.
  return {
    selection: computed(() => parsed.value.selection),
    invalid: computed(() => parsed.value.invalid),
    select: patch => router.push({ query: { ...route.query, ...queryOf(patch) }, hash: route.hash }),
    show: async (section, selection) => {
      await router.push({ query: selection ? queryOf(selection) : route.query, hash: `#${section}` });
      scrollTo(section);
    },
    canShow: section => ShownSectionSchema.safeParse(section).success,
    reset: keys => router.replace({ query: withoutKeys(keys), hash: route.hash })
  };
}

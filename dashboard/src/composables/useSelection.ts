import { computed, nextTick, type ComputedRef } from 'vue';
import { useRoute, useRouter, type LocationQuery, type LocationQueryRaw } from 'vue-router';
import {
  FIRST_SCREEN,
  SCREEN_OF,
  ShownScreenSchema,
  ShownSectionSchema,
  type PageSection,
  type ShownScreen
} from '@/constants';
import type { Evidence } from '@/service/api/data';
import {
  cellText,
  SELECTION_KEYS,
  SelectionSchema,
  type Selection,
  type SelectionKey
} from '@/service/schema/selection';

export interface UseSelection {
  /** The valid part of the address's selection; a key left out means the section's default. */
  selection: ComputedRef<Selection>;
  /** Keys whose value in the address is not a valid value. */
  invalid: ComputedRef<SelectionKey[]>;
  /**
   * Changes some keys and keeps the rest: one history entry, so the back button undoes it. With
   * `replace`, the entry in view is changed instead, for a value typed one letter at a time.
   */
  select: (patch: Selection, options?: { replace: boolean }) => Promise<unknown>;
  /** The screen the hash names; the first screen when it names none that is shown. */
  screen: ComputedRef<ShownScreen>;
  /**
   * Opens the screen a section is on and names it in the hash; with a selection, the address holds
   * exactly that selection. A section that shares its screen is scrolled into view.
   */
  show: (section: PageSection, selection?: Selection) => Promise<void>;
  /** Whether a section is on a shown screen; a link to one that is not stays hidden. */
  canShow: (section: PageSection) => boolean;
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

/** A value as the address writes it; a matrix cell, the only value that is not a scalar, as its three parts. */
const textOf = (value: NonNullable<Selection[SelectionKey]>) =>
  typeof value === 'object' ? cellText(value) : String(value);

/** The address form of a selection: every value as text, keys left out stay out. */
const queryOf = (selection: Selection): LocationQueryRaw =>
  Object.fromEntries(
    Object.entries(selection).map(([key, value]) => [key, value === undefined ? undefined : textOf(value)])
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

/** The screen a hash names, or the first screen. */
export const screenOf = (hash: string): ShownScreen => ShownScreenSchema.catch(FIRST_SCREEN).parse(hash.slice(1));

/** A section's element id; the bare name is the screen's, which the hash names. */
export const sectionElementId = (section: PageSection) => `section-${section}`;

/** Sections that share a screen with others are scrolled to; a screen of one opens at its top. */
const sharesScreen = (section: PageSection) =>
  ShownSectionSchema.options.filter(shown => SCREEN_OF[shown] === SCREEN_OF[section]).length > 1;

/** The selection the summary, the comparisons and the cases share, kept in the address's query. */
export function useSelection(): UseSelection {
  const route = useRoute();
  const router = useRouter();
  const parsed = computed(() => parse(route.query));

  const withoutKeys = (keys: readonly SelectionKey[]) =>
    Object.fromEntries(Object.entries(route.query).filter(([key]) => !keys.some(dropped => dropped === key)));

  // The hash names the screen in view, so a reload or a shared link opens there; changing the
  // selection keeps it.
  return {
    selection: computed(() => parsed.value.selection),
    invalid: computed(() => parsed.value.invalid),
    screen: computed(() => screenOf(route.hash)),
    select: (patch, options) =>
      router[options?.replace ? 'replace' : 'push']({ query: { ...route.query, ...queryOf(patch) }, hash: route.hash }),
    show: async (section, selection) => {
      await router.push({ query: selection ? queryOf(selection) : route.query, hash: `#${SCREEN_OF[section]}` });
      await nextTick();
      return sharesScreen(section) ? document.getElementById(sectionElementId(section))?.scrollIntoView() : undefined;
    },
    canShow: section =>
      ShownSectionSchema.safeParse(section).success && ShownScreenSchema.safeParse(SCREEN_OF[section]).success,
    reset: keys => router.replace({ query: withoutKeys(keys), hash: route.hash })
  };
}

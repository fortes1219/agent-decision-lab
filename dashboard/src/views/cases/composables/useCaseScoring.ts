import { computed, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { FIRST_SCREEN_SCORE_ID, reviewNoteOf } from '@/constants';
import { goBack, useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import { useGuideQuery } from '@/queries/use-guide-query';
import { useRunsQuery } from '@/queries/use-runs-query';
import type { Selection } from '@/service/schema/selection';
import { prefillQuestion } from '@/views/playground/composables/handoff';
import { SCORING_TEXT, VERSION_MODES } from '../constants';
import { pairedOf, shortcutsOf, versionDecisionsOf, versionModeOf, versionsOf } from './answers';
import { filtersOf, NO_FILTERS } from './filters';
import { rewriteViewOf } from './rewrites';
import { scoringOf, targetOf } from './scoring';

const focusFirstScreen = () => document.getElementById(FIRST_SCREEN_SCORE_ID)?.focus({ preventScroll: true });

/**
 * The scoring of one item (spec 4.7, 逐題評分): the item, comparison and seed come from the address;
 * switching the seed keeps the item. The way back returns to the place the reader left.
 */
export function useCaseScoring() {
  const index = useCaseIndexQuery();
  const experiments = useExperimentsQuery();
  const guide = useGuideQuery();
  const runs = useRunsQuery();
  const { selection, select, show, canShow } = useSelection();
  const router = useRouter();
  const { take, leave } = useReturnPoint();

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

  /** The version buttons; none while the guide is not read or when the comparison has one run. */
  const versions = computed(() => {
    const shown = target.value;
    return guide.data.value && shown?.item
      ? versionsOf(guide.data.value, shown.item, shown.comparison, shown.seeds, shown.seed)
      : [];
  });
  const paired = computed(() => {
    const shown = target.value;
    return guide.data.value && index.data.value && shown?.item
      ? pairedOf(guide.data.value, index.data.value, shown.item, shown.comparison)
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
    /** Whether the item was checked by hand, from its split's entry in runs.json. */
    reviewNote: computed(() => reviewNoteOf(runs.data.value?.datasets, item.value?.split)),
    detailError: computed(() => detail.error.value),
    retry: () => detail.refetch(),
    itemId: computed(() => target.value?.itemId),
    comparison: computed(() => target.value?.comparison ?? ''),
    seed: computed(() => target.value?.seed ?? null),
    groups: computed(() => target.value?.groups ?? []),
    filters: computed(() => filtersOf(selection.value)),
    outside: computed(() => Boolean(target.value?.outside)),
    versions,
    versionMode: computed(() =>
      target.value?.item ? versionModeOf(target.value.item, target.value.comparison) : VERSION_MODES.candidate
    ),
    versionDecisions: computed(() => versionDecisionsOf(versions.value, detail.data.value)),
    version: computed(() => versions.value.find(entry => entry.current)?.name ?? ''),
    paired,
    shortcuts: computed(() =>
      guide.data.value && index.data.value && target.value
        ? shortcutsOf(guide.data.value, index.data.value, target.value.comparison, target.value.itemId)
        : []
    ),
    /** The paired training item in the examples library; the way back returns to this item and button. */
    openExample: (button: HTMLElement) => {
      const shown = paired.value;
      if (!shown) {
        return;
      }
      leave(button);
      show('examples', { example: shown.itemId, against: shown.against });
    },
    rewrites: computed(() => {
      const item = detail.data.value?.rewrites;
      return item ? rewriteViewOf(item) : undefined;
    }),
    tryable: computed(() => canShow('playground')),
    /** A wording goes into the live comparison's question box; the reader sends it there and can come back. */
    tryRewrite: (prompt: string, button: HTMLElement) => {
      leave(button);
      prefillQuestion(prompt, { itemId: target.value?.itemId ?? '' });
      void show('playground');
    },
    matching: computed(() => target.value?.matching.length),
    empty: computed(() => Boolean(target.value && !target.value.itemId)),
    notFound: computed(() =>
      target.value?.itemId && !target.value.item ? SCORING_TEXT.notFound(target.value.itemId) : undefined
    ),
    setItem: (id: string) => choose({ item: id }),
    setSeed: (value: number) => choose({ seed: value }),
    /** Drops the filters and keeps the item and seed in view. */
    clear: () => choose(NO_FILTERS),
    /** Back to where the reader left, or to the first screen when the scoring was opened from a link. */
    back: async () => {
      const point = take();
      if (point) {
        return goBack(router, point);
      }
      await show('overview');
      await nextTick();
      return focusFirstScreen();
    }
  };
}

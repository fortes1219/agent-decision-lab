import { computed } from 'vue';
import { reviewNoteOf } from '@/constants';
import { useCaseDetailQuery } from '@/queries/use-case-detail-query';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useGuideQuery } from '@/queries/use-guide-query';
import { useManifestQuery } from '@/queries/use-manifest-query';
import { useRunsQuery } from '@/queries/use-runs-query';
import { countOf, examOf, featuredOf, regressedOf, teachingOf } from './guide';

/**
 * The guide's two cards (spec 4.1, items 1–3): the training item from guide.json, the test item and
 * its versions from the case index, and the decisions from that item's detail once it is read.
 */
export function useGuide() {
  const guide = useGuideQuery();
  const index = useCaseIndexQuery();
  const manifest = useManifestQuery();
  const runs = useRunsQuery();
  const detail = useCaseDetailQuery(computed(() => index.data.value && featuredOf(index.data.value)));
  const split = computed(() => index.data.value?.showcase.split);
  const countAt = (wanted?: 'train') =>
    computed(() => {
      const [data, at] = [manifest.data.value, wanted ?? split.value];
      return data && at && countOf(data, at);
    });

  return {
    /** Why the guide or the case index could not be read; the cards are left out then. */
    error: computed(() => guide.error.value ?? index.error.value),
    detailError: computed(() => detail.error.value),
    retry: () => detail.refetch(),
    split,
    /** Whether the shown items were checked by hand, from their split's entry in runs.json. */
    reviewNote: computed(() => reviewNoteOf(runs.data.value?.datasets, split.value)),
    trainCount: countAt('train'),
    testCount: countAt(),
    teaching: computed(() => guide.data.value && teachingOf(guide.data.value)),
    exam: computed(() => {
      const [data, content] = [index.data.value, guide.data.value];
      return data && content ? examOf(data, content, detail.data.value) : undefined;
    }),
    regressed: computed(() => index.data.value && regressedOf(index.data.value))
  };
}

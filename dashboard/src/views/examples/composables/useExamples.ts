import { computed } from 'vue';
import { useSelection } from '@/composables/useSelection';
import { useGuideQuery } from '@/queries/use-guide-query';
import { useTrainingExamplesQuery } from '@/queries/use-training-examples-query';
import type { Action } from '@/service/schema/common';
import { categoriesOf, libraryOf, tableOf, totalsOf } from './library';

/**
 * The training examples screen's state (spec 4.10): read from the address, changed through it. A
 * reader who turns the page, picks an action or types drops the named item; a new filter goes back
 * to the first page.
 */
export function useExamples() {
  const examples = useTrainingExamplesQuery();
  const guide = useGuideQuery();
  const { selection, select } = useSelection();
  const data = computed(() => examples.data.value);
  const fresh = { example: undefined, page: undefined };

  return {
    error: computed(() => examples.error.value),
    retry: () => examples.refetch(),
    /**
     * Once the list and the table above it can both be laid out: the table waits for guide.json, and
     * a list drawn first would be pushed down under it, away from the row the address names.
     */
    ready: computed(() => Boolean(data.value && (guide.data.value || guide.error.value))),
    library: computed(() => data.value && libraryOf(data.value, selection.value)),
    table: computed(() => data.value && guide.data.value && tableOf(data.value, guide.data.value)),
    categories: computed(() => data.value && categoriesOf(data.value)),
    totals: computed(() => data.value && totalsOf(data.value)),
    category: computed(() => selection.value.category),
    search: computed(() => selection.value.q ?? ''),
    setPage: (page: number) => select({ example: undefined, page }),
    setCategory: (category?: Action) => select({ ...fresh, category }),
    /** Typed one letter at a time, so the entry in view changes instead of adding one per letter. */
    setSearch: (q: string) => select({ ...fresh, q: q || undefined }, { replace: true }),
    /** A row of the list: its item in the drawer, the filters kept. */
    pick: (example: string) => select({ example }),
    /** The drawer's previous or next item, in place of the one shown. */
    step: (example: string) => select({ example }, { replace: true }),
    /** The drawer closes; the list stays on the page it showed. */
    close: (page: number) => select({ example: undefined, page }),
    /** A row of the table: its item, under its action, with the search cleared. */
    open: (example: string, category: Action) => select({ ...fresh, example, category, q: undefined })
  };
}

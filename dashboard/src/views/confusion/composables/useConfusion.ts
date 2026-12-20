import { computed } from 'vue';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useConfusionQuery } from '@/queries/use-confusion-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import type { MatrixColumn, MatrixRow } from '@/service/schema/common';
import type { Selection } from '@/service/schema/selection';
import { casesOf, matrixOf, matrixView, runOptionsOf } from './matrix';

/** The address key of each side's run. */
const SIDE_PATCHES = {
  left: (run: string): Selection => ({ left: run }),
  right: (run: string): Selection => ({ right: run })
};
export type Side = keyof typeof SIDE_PATCHES;

/**
 * The decision matrices (spec 4.3): a run on each side, the export's defaults until the reader picks
 * others; picking a cell lists its items in the cases below.
 */
export function useConfusion() {
  const confusion = useConfusionQuery();
  const experiments = useExperimentsQuery();
  const index = useCaseIndexQuery();
  const { selection, select, show, canShow } = useSelection();
  const { leave } = useReturnPoint();

  const sides = computed(() => {
    const data = confusion.data.value;
    const names = experiments.data.value;
    if (!data || !names) {
      return undefined;
    }
    const left = matrixOf(data, selection.value.left, data.default_left);
    const right = matrixOf(data, selection.value.right, data.default_right);
    const views = [left, right].flatMap(matrix => (matrix ? [matrixView(names, matrix, selection.value.cell)] : []));
    return { options: runOptionsOf(data, names), left: left?.run, right: right?.run, views };
  });

  return {
    error: computed(() => confusion.error.value ?? experiments.error.value ?? index.error.value),
    sides,
    /** Whether a cell can list its items: only once the case list is on the page and the index is read. */
    pickable: computed(() => canShow('caselist') && index.data.value !== undefined),
    /** Another run on one side; the cell picked stays, it names its own run. */
    setRun: (side: Side, run: string) => select(SIDE_PATCHES[side](run)),
    /** A cell's items in the test library; the way back returns to this cell. */
    pick: (run: string, row: MatrixRow, column: MatrixColumn, from: HTMLElement) => {
      const data = index.data.value;
      const shown = sides.value;
      if (!data || !shown?.left || !shown.right) {
        return;
      }
      leave(from);
      show('caselist', {
        metric: selection.value.metric,
        ...casesOf(data, shown.left, shown.right, { run, row, column })
      });
    }
  };
}

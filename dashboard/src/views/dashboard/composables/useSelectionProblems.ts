import { computed, type ComputedRef } from 'vue';
import { SPLIT_LABELS } from '@/constants';
import { useSelection } from '@/composables/useSelection';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import type { Experiments } from '@/service/api/data';
import type { Selection, SelectionKey } from '@/service/schema/selection';
import { PROBLEM_TEXT, SELECTION_KEY_LABELS } from '../constants';

export interface SelectionProblem {
  keys: SelectionKey[];
  reason: string;
}

/** Combinations the exported files cannot show; each rule returns its problem or nothing. */
const RULES: ((selection: Selection, experiments: Experiments) => SelectionProblem | undefined)[] = [
  (selection, experiments) =>
    selection.cmp !== undefined && !experiments.comparisons.some(comparison => comparison.id === selection.cmp)
      ? { keys: ['cmp'], reason: PROBLEM_TEXT.unknownComparison(selection.cmp) }
      : undefined,
  (selection, experiments) => {
    const comparison = experiments.comparisons.find(candidate => candidate.id === selection.cmp);
    return comparison && selection.split !== undefined && comparison.split !== selection.split
      ? {
          keys: ['split'],
          reason: PROBLEM_TEXT.splitMismatch(
            comparison.id,
            SPLIT_LABELS[comparison.split],
            SPLIT_LABELS[selection.split]
          )
        }
      : undefined;
  }
];

/** Every reason the address's selection cannot be shown, and a reset that drops the keys involved. */
export function useSelectionProblems(): { problems: ComputedRef<SelectionProblem[]>; reset: () => Promise<unknown> } {
  const { selection, invalid, reset } = useSelection();
  const experiments = useExperimentsQuery();
  const problems = computed(() => {
    const data = experiments.data.value;
    const unreadable = invalid.value.map(key => ({
      keys: [key],
      reason: PROBLEM_TEXT.invalid(SELECTION_KEY_LABELS[key])
    }));
    const conflicts = data ? RULES.flatMap(rule => rule(selection.value, data) ?? []) : [];
    return [...unreadable, ...conflicts];
  });
  return { problems, reset: () => reset(problems.value.flatMap(problem => problem.keys)) };
}

import { computed } from 'vue';
import { DIRECTION_LABELS, METRIC_LABELS } from '@/constants';
import { useRouter } from 'vue-router';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import type { Experiments } from '@/service/api/data';
import { MetricSchema, type Metric } from '@/service/schema/common';
import { casesOf, comparisonOf, diffRows, metricOf, type DiffRow } from './diff';

/** One ablation's details: its question, notes, changed settings, every metric and raw-output agreement. */
function detailsOf(experiments: Experiments) {
  return experiments.ablations.flatMap(ablation =>
    experiments.comparisons
      .filter(comparison => comparison.id === ablation.comparison)
      .map(comparison => ({
        ...ablation,
        /** More than one setting changed: the difference cannot be put down to any one of them. */
        several: ablation.changes.length > 1,
        /** Every metric of this comparison, labelled by metric name. */
        metrics: MetricSchema.options.flatMap(metric =>
          diffRows(experiments, [{ id: comparison.id, label: METRIC_LABELS[metric].name }], metric)
        ),
        agreement: comparison.raw_output_agreement
      }))
  );
}

/** The ablation table (spec 4.5): each comparison's change, test set, difference and interval. */
function ablationOf(experiments: Experiments, metric: Metric, selected: string) {
  return {
    metric,
    selected,
    directionLabel: DIRECTION_LABELS[experiments.metric_directions[metric]],
    rows: diffRows(
      experiments,
      experiments.ablations.map(ablation => ({ id: ablation.comparison, label: ablation.title })),
      metric
    ),
    details: detailsOf(experiments),
    notRun: experiments.not_run
  };
}
export type AblationView = ReturnType<typeof ablationOf>;
export type AblationDetail = AblationView['details'][number];

export function useAblation() {
  const experiments = useExperimentsQuery();
  const { selection, show, canShow } = useSelection();
  const { leave } = useReturnPoint();
  const router = useRouter();
  const ablation = computed(() => {
    const data = experiments.data.value;
    return data && ablationOf(data, metricOf(data, selection.value), comparisonOf(data, selection.value));
  });
  return {
    error: computed(() => experiments.error.value),
    ablation,
    /** Whether an ablation can open its cases: only once the cases section is on the page. */
    openable: canShow('caselist'),
    /** The comparison's changed items in the test library; the way back returns here, to what opened it. */
    open: (row: DiffRow, from: HTMLElement) => {
      const shown = ablation.value;
      if (!shown) {
        return;
      }
      leave(router.currentRoute.value.fullPath, from);
      show('caselist', casesOf(row, shown.metric));
    }
  };
}

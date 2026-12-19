import { computed } from 'vue';
import { useSelection } from '@/composables/useSelection';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import type { Cell, Comparison, ComparisonMetric, Experiment, Experiments } from '@/service/api/data';
import type { Metric } from '@/service/schema/common';
import { refOf, type RefStep } from '@/service/ref';
import { cellNameOf } from '@/composables/decision';

const experimentRef = (id: string, ...rest: RefStep[]) => refOf('experiments.json', ['experiments', 'id', id], ...rest);

/** The comparison and the experiment it belongs to. */
function sourcesOf(experiments: Experiments, comparisonId: string) {
  const comparison = experiments.comparisons.find(candidate => candidate.id === comparisonId);
  const experiment = experiments.experiments.find(candidate => candidate.id === comparison?.experiment);
  return comparison && experiment ? { comparison, experiment } : undefined;
}

interface Parts {
  experiments: Experiments;
  experiment: Experiment;
  comparison: Comparison;
  value: ComparisonMetric;
  baseline: Cell;
  candidate: Cell;
  metric: Metric;
}

/** One cell as a bar: its names, its mean on the main metric and how many runs it averages. */
const barOf = ({ experiments, experiment, metric }: Parts, cell: Cell) => ({
  ...cellNameOf(experiments, experiment.id, cell.id),
  mean: cell.metrics[metric].mean,
  runs: cell.runs.length,
  refs: {
    mean: experimentRef(experiment.id, ['cells', 'id', cell.id], 'metrics', metric, 'mean'),
    runs: experimentRef(experiment.id, ['cells', 'id', cell.id], 'runs')
  }
});

/** The baseline's item counts, counted item by item by the exporter, with their places. */
function countsOf({ experiment, baseline }: Parts) {
  const counts = baseline.counts[0];
  return (
    counts && {
      cell: baseline.id,
      ...counts,
      ref: (field: string) =>
        experimentRef(experiment.id, ['cells', 'id', baseline.id], ['counts', 'run', counts.run], field)
    }
  );
}

function viewOf(parts: Parts) {
  const { experiment, comparison, value, metric } = parts;
  const first = barOf(parts, parts.baseline);
  const second = barOf(parts, parts.candidate);
  const metricRef = (field: string) =>
    refOf('experiments.json', ['comparisons', 'id', comparison.id], ['metrics', 'metric', metric], field);
  return {
    comparison: comparison.id,
    metric,
    count: { value: experiment.count, ref: experimentRef(experiment.id, 'count') },
    bars: [first, second],
    /** Both cells under one setting of the grid, so the difference is the model's. */
    setting: first.setting === second.setting ? first.setting : undefined,
    diff: { value: value.observed_diff, low: value.low, high: value.high, source: value.source },
    diffRefs: { diff: metricRef('observed_diff'), low: metricRef('low'), high: metricRef('high') },
    baselineCounts: countsOf(parts)
  };
}

/**
 * The whole test set for the showcase's comparison (spec 4.1, item 4): both cells' main-metric rate
 * on one 0–100% scale with how many runs each averages, the observed difference and its interval,
 * and the baseline's item counts behind "valid is not right". Every value carries its place.
 */
function totalsOf(experiments: Experiments, comparisonId: string) {
  const sources = sourcesOf(experiments, comparisonId);
  if (!sources) {
    return undefined;
  }
  const { comparison, experiment } = sources;
  const metric = experiments.primary.metric;
  const value = comparison.metrics.find(candidate => candidate.metric === metric);
  const baseline = experiment.cells.find(cell => cell.id === comparison.baseline);
  const candidate = experiment.cells.find(cell => cell.id === comparison.candidate);
  return value && baseline && candidate
    ? viewOf({ experiments, experiment, comparison, value, baseline, candidate, metric })
    : undefined;
}
export type Totals = NonNullable<ReturnType<typeof totalsOf>>;

export function useTotals() {
  const experiments = useExperimentsQuery();
  const index = useCaseIndexQuery();
  const { selection, show } = useSelection();
  const totals = computed(() => {
    const comparison = index.data.value?.showcase.comparison;
    return experiments.data.value && comparison !== undefined
      ? totalsOf(experiments.data.value, comparison)
      : undefined;
  });
  return {
    error: computed(() => experiments.error.value),
    totals,
    /** The 2×2 grid on the main metric with this comparison picked; the first screen's item stays. */
    toGrid: () =>
      totals.value && show('grid', { ...selection.value, cmp: totals.value.comparison, metric: totals.value.metric })
  };
}

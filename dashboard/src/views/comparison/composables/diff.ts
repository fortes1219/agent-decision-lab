import type { Comparison, ComparisonMetric, Experiments, SeedCounts } from '@/service/api/data';
import { refOf, type RefStep } from '@/service/ref';
import type { Metric } from '@/service/schema/common';
import type { Selection } from '@/service/schema/selection';

const comparisonRef = (id: string, ...rest: RefStep[]) => refOf('experiments.json', ['comparisons', 'id', id], ...rest);

/** One comparison on the diff chart and in its table, for the selected metric. */
function rowOf(comparison: Comparison, value: ComparisonMetric, label: string) {
  const metricRef = (field: string) => comparisonRef(comparison.id, ['metrics', 'metric', value.metric], field);
  return {
    id: comparison.id,
    label,
    split: comparison.split,
    /** Items in the test set: the items, not items times seeds. */
    count: comparison.count,
    diff: value.observed_diff,
    low: value.low,
    high: value.high,
    verdict: value.verdict,
    validResamples: value.valid_resamples,
    source: value.source,
    /** Per seed: how many items got worse and better. */
    counts: comparison.counts,
    /** The place in experiments.json of each value shown. */
    refs: {
      diff: metricRef('observed_diff'),
      low: metricRef('low'),
      high: metricRef('high'),
      resamples: metricRef('valid_resamples'),
      count: comparisonRef(comparison.id, 'count'),
      regressed: comparisonRef(comparison.id, 'counts[*]', 'regressed'),
      improved: comparisonRef(comparison.id, 'counts[*]', 'improved')
    }
  };
}
export type DiffRow = ReturnType<typeof rowOf>;

/** The rows for these comparisons, in this order, each with its label; a comparison not exported is left out. */
export function diffRows(
  experiments: Experiments,
  labelled: readonly { id: string; label: string }[],
  metric: Metric
): DiffRow[] {
  return labelled.flatMap(({ id, label }) => {
    const comparison = experiments.comparisons.find(candidate => candidate.id === id);
    const value = comparison?.metrics.find(candidate => candidate.metric === metric);
    return comparison && value ? [rowOf(comparison, value, label)] : [];
  });
}

/** The metric and comparison the sections show: the address's, or the export's primary pair. */
export const metricOf = (experiments: Experiments, selection: Selection): Metric =>
  selection.metric ?? experiments.primary.metric;

export const comparisonOf = (experiments: Experiments, selection: Selection): string =>
  selection.cmp ?? experiments.primary.comparison;

/** The selection that opens a comparison's pair of runs in the cases section. */
/** A comparison's items in the test library whose answer changed: the improved and the regressed ones. */
export const casesOf = (row: DiffRow, metric: Metric): Selection => ({
  metric,
  cmp: row.id,
  split: row.split,
  status: 'all',
  outcome: 'changed'
});

/** Smallest and largest of a count over seeds. */
export const rangeOf = (counts: SeedCounts[], field: 'regressed' | 'improved'): [number, number] => {
  const values = counts.map(seed => seed[field]);
  return [Math.min(...values), Math.max(...values)];
};

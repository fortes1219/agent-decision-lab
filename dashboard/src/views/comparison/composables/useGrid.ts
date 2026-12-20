import { computed } from 'vue';
import { DIRECTION_LABELS, METRIC_LABELS } from '@/constants';
import { useRouter } from 'vue-router';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { formatRange } from '@/format';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import { useFormatErrorsQuery } from '@/queries/use-format-errors-query';
import { useGuideQuery } from '@/queries/use-guide-query';
import { useRunsQuery } from '@/queries/use-runs-query';
import type { Cell, Comparison, Experiment, Experiments, FormatErrorsFile, Guide, Runs } from '@/service/api/data';
import { refOf, type RefStep } from '@/service/ref';
import { MetricSchema, type Metric, type Scalar } from '@/service/schema/common';
import { COMPANION_METRICS, CONDITION_LABELS, PER_CLASS_METRICS } from '../constants';
import { casesOf, comparisonOf, diffRows, metricOf, type DiffRow } from './diff';

const cellRef = (experiment: Experiment, cell: Cell, ...rest: string[]) =>
  refOf('experiments.json', ['experiments', 'id', experiment.id], ['cells', 'id', cell.id], ...rest);

/** A version's plain name by its training seed, as the guide names it; none for a seed it does not name. */
const versionOf = (guide: Guide | undefined, seed: number | null) =>
  guide?.versions.find(version => version.seed === seed);

/** How many outputs per run were valid JSON yet not exactly right, as the range over the cell's runs. */
function validWrongOf(experiment: Experiment, cell: Cell) {
  const values = cell.counts.map(count => count.valid_not_exact);
  return {
    text: formatRange([Math.min(...values), Math.max(...values)]),
    ref: cellRef(experiment, cell, 'counts[*]', 'valid_not_exact')
  };
}

interface CellParts {
  experiment: Experiment;
  metric: Metric;
  guide?: Guide;
  selected?: Comparison;
}

/** One cell of the grid for a metric: the mean, the spread over the versions and each version's value. */
function cellView({ experiment, metric, guide, selected }: CellParts, cell: Cell) {
  const value = cell.metrics[metric];
  const companion = COMPANION_METRICS[metric];
  return {
    id: cell.id,
    label: cell.label,
    plain: cell.plain_label,
    selected: cell.id === selected?.baseline || cell.id === selected?.candidate,
    seeded: cell.runs.length > 1,
    mean: value.mean,
    meanRef: cellRef(experiment, cell, 'metrics', metric, 'mean'),
    std: value.std,
    stdRef: cellRef(experiment, cell, 'metrics', metric, 'std'),
    validWrong: validWrongOf(experiment, cell),
    runs: value.runs.map(run => ({
      ...run,
      version: versionOf(guide, run.seed)?.name,
      ref: refOf(
        'experiments.json',
        ['experiments', 'id', experiment.id],
        ['cells', 'id', cell.id],
        'metrics',
        metric,
        ['runs', 'run', run.run],
        'value'
      )
    })),
    companion: companion && {
      metric: companion,
      mean: cell.metrics[companion].mean,
      ref: cellRef(experiment, cell, 'metrics', companion, 'mean')
    }
  };
}
export type GridCell = ReturnType<typeof cellView>;

/** Per cell and run, each action's precision, recall, F1 and support, for a metric read per action. */
function perClassOf(experiment: Experiment, metric: Metric) {
  const rows = experiment.cells.flatMap(cell =>
    cell.per_class.map(row => ({
      ...row,
      cell: cell.label,
      ref: (field: string) => cellRef(experiment, cell, `per_class[key=${row.key}]`, field)
    }))
  );
  return PER_CLASS_METRICS.includes(metric) ? rows : [];
}
export type PerClassRow = ReturnType<typeof perClassOf>[number];

/**
 * The column the primary comparison's cells are in: their plain names carry no setting, so they
 * name the rows in plain words.
 */
const mainColumnOf = (experiments: Experiments, primary?: Comparison) =>
  Math.max(...experiments.grid.rows.map(row => row.cells.indexOf(primary?.baseline ?? '')));

/** The grid of the export's grid experiment, its comparisons and their plain names, for the selected metric. */
function gridOf(experiments: Experiments, metric: Metric, selected: string, guide?: Guide) {
  const experiment = experiments.experiments.find(candidate => candidate.id === experiments.grid.experiment);
  if (!experiment) {
    return undefined;
  }
  const cells = experiment.cells;
  const plainOf = (id?: string) => cells.find(cell => cell.id === id)?.plain_label ?? id;
  const find = (id: string) => experiments.comparisons.find(comparison => comparison.id === id);
  const column = mainColumnOf(experiments, find(experiments.primary.comparison));
  const parts = { experiment, metric, guide, selected: find(selected) };
  const labelled = experiments.grid.comparisons.flatMap(id =>
    experiments.comparisons
      .filter(comparison => comparison.id === id)
      .map(comparison => ({ id, label: `${plainOf(comparison.baseline)} → ${plainOf(comparison.candidate)}` }))
  );
  return {
    experiment,
    metric,
    direction: experiments.metric_directions[metric],
    selected,
    columns: experiments.grid.columns,
    rows: experiments.grid.rows.map(row => ({
      label: plainOf(row.cells[column]),
      cells: row.cells.flatMap(id => cells.filter(cell => cell.id === id).map(cell => cellView(parts, cell)))
    })),
    diffs: diffRows(experiments, labelled, metric),
    perClass: perClassOf(experiment, metric)
  };
}

/** The listed run settings, each shared by every run of the grid or changed by its design, by plain name. */
function conditionsOf(runs: Runs, cells: Cell[]) {
  const byCell = cells.map(cell => ({ cell, records: runs.runs.filter(record => cell.runs.includes(record.run)) }));
  const records = byCell.flatMap(({ records }) => records);
  const valueOf = (run: string, field: string, value: Scalar | undefined) => ({
    run,
    value,
    ref: refOf('runs.json', ['runs', 'run', run], 'fields', field)
  });
  return Object.entries(CONDITION_LABELS)
    .filter(([field]) => records.some(record => field in record.fields))
    .map(([field, label]) => ({
      field,
      label,
      shared: new Set(records.map(record => JSON.stringify(record.fields[field]))).size === 1,
      values: byCell.map(({ cell, records: own }) => ({
        cell: cell.plain_label,
        runs: own.map(record => valueOf(record.run, field, record.fields[field]))
      }))
    }));
}

export type GridCondition = ReturnType<typeof conditionsOf>[number];

/** Per run of the grid: how many outputs were not JSON, or JSON that did not match the schema. */
function formatRowsOf(file: FormatErrorsFile, cells: Cell[]) {
  return cells.flatMap(cell =>
    file.runs
      .filter(row => cell.runs.includes(row.run))
      .map(row => ({
        ...row,
        cell: cell.label,
        ref: (field: string) => refOf('format_errors.json', ['runs', 'run', row.run], field)
      }))
  );
}

export type GridView = NonNullable<ReturnType<typeof gridOf>>;
export type FormatRow = ReturnType<typeof formatRowsOf>[number];

/** The comparison in view and its statistics: resamples, the metric's valid resamples and source. */
function methodOf(experiments: Experiments, comparisonId: string, metric: Metric) {
  const comparison = experiments.comparisons.find(candidate => candidate.id === comparisonId);
  const value = comparison?.metrics.find(candidate => candidate.metric === metric);
  const ref = (...rest: RefStep[]) => refOf('experiments.json', ['comparisons', 'id', comparisonId], ...rest);
  return (
    comparison &&
    value && {
      resamples: { value: comparison.resamples, ref: ref('resamples') },
      valid: { value: value.valid_resamples, ref: ref(['metrics', 'metric', metric], 'valid_resamples') },
      source: value.source
    }
  );
}

/** The 2×2 grid (spec 4.2): four cells, their four comparisons, the settings they share. */
export function useGrid() {
  const experiments = useExperimentsQuery();
  const runs = useRunsQuery();
  const formatErrors = useFormatErrorsQuery();
  const guide = useGuideQuery();
  const { selection, select, show, canShow } = useSelection();
  const { leave } = useReturnPoint();
  const router = useRouter();

  const grid = computed(() => {
    const data = experiments.data.value;
    return data && gridOf(data, metricOf(data, selection.value), comparisonOf(data, selection.value), guide.data.value);
  });
  const cells = computed(() => grid.value?.experiment.cells ?? []);
  const conditions = computed(() => runs.data.value && conditionsOf(runs.data.value, cells.value));

  return {
    error: computed(() => experiments.error.value ?? runs.error.value ?? formatErrors.error.value),
    grid,
    directions: computed(() => experiments.data.value?.metric_directions),
    conditions,
    /** The settings the 2×2 changes, by plain name. */
    changed: computed(() => (conditions.value ?? []).filter(condition => !condition.shared).map(item => item.label)),
    method: computed(
      () =>
        experiments.data.value && grid.value && methodOf(experiments.data.value, grid.value.selected, grid.value.metric)
    ),
    promptFile: computed(() => runs.data.value?.prompt_file),
    formatRows: computed(() => formatErrors.data.value && formatRowsOf(formatErrors.data.value, cells.value)),
    metricItems: MetricSchema.options.map(metric => ({ value: metric, label: METRIC_LABELS[metric].name })),
    directionLabel: computed(() => grid.value && DIRECTION_LABELS[grid.value.direction]),
    setMetric: (metric: Metric) => select({ metric }),
    /** Whether a comparison can open its cases: only once the cases section is on the page. */
    openable: canShow('caselist'),
    /** The comparison's changed items in the test library; the way back returns here, to what opened it. */
    open: (row: DiffRow, from: HTMLElement) => {
      const shown = grid.value;
      if (!shown) {
        return;
      }
      leave(router.currentRoute.value.fullPath, from);
      show('caselist', casesOf(row, shown.metric));
    }
  };
}

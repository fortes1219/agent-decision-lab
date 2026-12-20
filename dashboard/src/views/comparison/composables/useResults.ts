import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useReturnPoint } from '@/composables/useReturnPoint';
import { useSelection } from '@/composables/useSelection';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import { useGuideQuery } from '@/queries/use-guide-query';
import { formatCount } from '@/format';
import type { CaseIndex, Cell, Comparison, Experiment, Experiments, Guide, SeedCounts } from '@/service/api/data';

import { refOf, type RefStep } from '@/service/ref';
import type { Metric } from '@/service/schema/common';
import type { Outcome, Selection } from '@/service/schema/selection';
import { RESULTS_TEXT } from '../constants';

const experimentRef = (id: string, ...rest: RefStep[]) => refOf('experiments.json', ['experiments', 'id', id], ...rest);

interface Primary {
  comparison: Comparison;
  experiment: Experiment;
  baseline: Cell;
  candidate: Cell;
  metric: Metric;
}

/** The primary comparison of the export with its experiment and both cells. */
const primaryOf = (experiments: Experiments): Primary | undefined =>
  experiments.comparisons
    .filter(comparison => comparison.id === experiments.primary.comparison)
    .flatMap(comparison =>
      experiments.experiments
        .filter(experiment => experiment.id === comparison.experiment)
        .flatMap(experiment => {
          const baseline = experiment.cells.find(cell => cell.id === comparison.baseline);
          const candidate = experiment.cells.find(cell => cell.id === comparison.candidate);
          return baseline && candidate
            ? [{ comparison, experiment, baseline, candidate, metric: experiments.primary.metric }]
            : [];
        })
    )[0];

/** A cell's plain name and its mean on the primary metric, with the mean's place. */
const meanOf = ({ experiment, metric }: Primary, cell: Cell) => ({
  name: cell.plain_label,
  value: cell.metrics[metric].mean,
  ref: experimentRef(experiment.id, ['cells', 'id', cell.id], 'metrics', metric, 'mean')
});

/** Each run's items exactly right out of all items, read from the export's counts, with their places. */
const countsOf = ({ experiment }: Primary, cell: Cell) =>
  cell.counts.map(count => ({
    run: count.run,
    exact: count.exact,
    total: count.total,
    refs: {
      exact: experimentRef(experiment.id, ['cells', 'id', cell.id], ['counts', 'run', count.run], 'exact'),
      total: experimentRef(experiment.id, ['cells', 'id', cell.id], ['counts', 'run', count.run], 'total')
    }
  }));

/**
 * The three numbers (spec 4.2, item 1): the original model's rate and items right, the versions'
 * average, and the observed difference with the two rates it subtracts. The average is the export's
 * mean of the unrounded run rates.
 */
function headlineOf(primary: Primary) {
  const { comparison, experiment, metric } = primary;
  const value = comparison.metrics.find(candidate => candidate.metric === metric);
  return {
    count: { value: experiment.count, ref: experimentRef(experiment.id, 'count') },
    baseline: { ...meanOf(primary, primary.baseline), counts: countsOf(primary, primary.baseline) },
    average: meanOf(primary, primary.candidate),
    diff: value && {
      value: value.observed_diff,
      source: value.source,
      ref: refOf(
        'experiments.json',
        ['comparisons', 'id', comparison.id],
        ['metrics', 'metric', metric],
        'observed_diff'
      )
    }
  };
}
export type Headline = ReturnType<typeof headlineOf>;

/** One bar per version (spec 4.2, item 2): its name from the guide, its items right and its rate. */
function versionBarsOf(primary: Primary, guide: Guide) {
  const { experiment, candidate, metric } = primary;
  return countsOf(primary, candidate).flatMap(count => {
    const run = candidate.metrics[metric].runs.find(entry => entry.run === count.run);
    const version = guide.versions.find(entry => entry.seed === run?.seed);
    return run && version
      ? [
          {
            ...count,
            name: RESULTS_TEXT.version(version.name),
            rate: run.value,
            rateRef: experimentRef(
              experiment.id,
              ['cells', 'id', candidate.id],
              'metrics',
              metric,
              ['runs', 'run', count.run],
              'value'
            )
          }
        ]
      : [];
  });
}
export type VersionBar = ReturnType<typeof versionBarsOf>[number];

/** The test library on the primary comparison at one version, every status, with one outcome. */
const librarySelectionOf = (primary: Primary, seed: number | null, outcome: Outcome): Selection => ({
  cmp: primary.comparison.id,
  split: primary.comparison.split,
  seed: seed ?? undefined,
  status: 'all',
  outcome
});

/** Items each side got wrong, and items whose answer changed, at one version: from the comparison's counts. */
const OUTCOME_COUNTS: Record<Outcome, (counts: SeedCounts) => number> = {
  base_wrong: counts => counts.improved + counts.both_wrong,
  ft_wrong: counts => counts.regressed + counts.both_wrong,
  changed: counts => counts.improved + counts.regressed
};

/** A way into the test library: its text names the version and how many items it lists. */
const linkOf = (primary: Primary, counts: SeedCounts, outcome: Outcome, text: (count: string) => string) => ({
  text: text(formatCount(OUTCOME_COUNTS[outcome](counts))),
  selection: librarySelectionOf(primary, counts.seed, outcome)
});
export type LibraryLink = ReturnType<typeof linkOf>;

/**
 * The ways from the results into the test library (spec section 3, 追溯路徑): the original model's
 * wrong items, the first version's wrong items for the average, the items whose answer changed for
 * the difference, and each version's wrong items under its bar.
 */
function linksOf(primary: Primary, guide: Guide) {
  const nameOf = (seed: number | null) =>
    RESULTS_TEXT.version(guide.versions.find(entry => entry.seed === seed)?.name ?? String(seed));
  const versions = primary.comparison.counts.map(counts => ({
    run: counts.candidate_run,
    link: linkOf(primary, counts, 'ft_wrong', count => RESULTS_TEXT.toWrong(nameOf(counts.seed), count))
  }));
  const first = primary.comparison.counts[0];
  return {
    baseline: first && linkOf(primary, first, 'base_wrong', RESULTS_TEXT.toBaselineWrong),
    average: first && linkOf(primary, first, 'ft_wrong', count => RESULTS_TEXT.toWrong(nameOf(first.seed), count)),
    diff: first && linkOf(primary, first, 'changed', count => RESULTS_TEXT.toChanged(nameOf(first.seed), count)),
    versions
  };
}
export type ResultLinks = ReturnType<typeof linksOf>;

/** The first item whose versions decided it differently in the primary comparison, as a scoring address. */
function differingOf(index: CaseIndex, comparison: string) {
  const item = index.items.find(
    candidate =>
      new Set(
        candidate.comparisons
          .filter(row => row.comparison === comparison)
          .map(row => candidate.runs[row.candidate_run]?.exact)
      ).size > 1
  );
  return item && { cmp: comparison, split: item.split, item: item.item_id };
}

/** The whole results on one test set (spec 4.2): the three numbers, the versions and a way to an item they split on. */
export function useResults() {
  const experiments = useExperimentsQuery();
  const guide = useGuideQuery();
  const index = useCaseIndexQuery();
  const { show } = useSelection();
  const { leave } = useReturnPoint();
  const router = useRouter();

  const primary = computed(() => experiments.data.value && primaryOf(experiments.data.value));
  const differing = computed(
    () => index.data.value && primary.value && differingOf(index.data.value, primary.value.comparison.id)
  );

  return {
    headline: computed(() => primary.value && headlineOf(primary.value)),
    versions: computed(() => (primary.value && guide.data.value ? versionBarsOf(primary.value, guide.data.value) : [])),
    differing,
    links: computed(() => (primary.value && guide.data.value ? linksOf(primary.value, guide.data.value) : undefined)),
    /** The test library with a link's filters; the way back returns here, to the button that left. */
    openLibrary: (selection: Selection, button: HTMLElement) => {
      leave(router.currentRoute.value.fullPath, button);
      show('caselist', selection);
    },
    /** The item's scoring; the way back returns here, to the button that left. */
    openDiffering: (button: HTMLElement) => {
      const address = differing.value;
      if (!address) {
        return;
      }
      leave(router.currentRoute.value.fullPath, button);
      show('cases', address);
    }
  };
}

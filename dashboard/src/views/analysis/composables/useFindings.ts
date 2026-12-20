import { computed, type ComputedRef } from 'vue';
import { selectionOf, useSelection } from '@/composables/useSelection';
import { useCaseIndexQuery } from '@/queries/use-case-index-query';
import { useExperimentsQuery } from '@/queries/use-experiments-query';
import { useFindingsQuery } from '@/queries/use-findings-query';
import type { CaseIndex, Experiments, Finding } from '@/service/api/data';
import type { AppError } from '@/service/error';
import { refOf } from '@/service/ref';
import { EVIDENCE_DEFAULTS, EVIDENCE_TARGETS, STATED_ELSEWHERE } from '../constants';

/** The section a finding's evidence opens: evidence on items opens the test library, not one item's scoring. */
const targetOf = (evidence: NonNullable<Finding['evidence']>) => EVIDENCE_TARGETS[evidence.section] ?? evidence.section;

/**
 * A risk measured in another experiment than the main comparison's: that experiment's item count,
 * and the subset the risk is about. The main comparison is named so the two are not confused.
 */
function otherExperimentOf(finding: Finding, experiments: Experiments, index: CaseIndex) {
  const evidence = finding.evidence;
  if (!evidence) {
    return undefined;
  }
  const comparisonOf = (id: string | null) => experiments.comparisons.find(candidate => candidate.id === id);
  const main = comparisonOf(index.showcase.comparison);
  const experiment = experiments.experiments.find(
    candidate => candidate.id === comparisonOf(evidence.comparison)?.experiment
  );
  return main && experiment && experiment.id !== main.experiment
    ? {
        split: experiment.split,
        count: {
          value: experiment.count,
          ref: refOf('experiments.json', ['experiments', 'id', experiment.id], 'count')
        },
        subset: subsetOf(index, evidence.subset),
        main: `${main.baseline} → ${main.candidate}`
      }
    : undefined;
}

/** How many items a subset of the index holds, with its place. */
function subsetOf(index: CaseIndex, id: string | null) {
  const subset = index.subsets.find(candidate => candidate.id === id);
  return (
    subset && { value: subset.items.length, ref: refOf('cases/index.json', ['subsets', 'id', subset.id], 'items') }
  );
}
export type OtherExperiment = NonNullable<ReturnType<typeof otherExperimentOf>>;

export interface UseFindings {
  error: ComputedRef<AppError | null>;
  /** The risks, each with the other experiment it was measured in, if any. */
  risks: ComputedRef<{ finding: Finding; other?: OtherExperiment }[]>;
  /** The findings no other screen already states. */
  findings: ComputedRef<Finding[]>;
  limitations: ComputedRef<Finding[]>;
  /** Whether a finding's evidence is in a section on the page. */
  canOpen: (finding: Finding) => boolean;
  /** Opens the screen holding a finding's evidence, with the selection that shows it. */
  open: (finding: Finding) => void;
}

/**
 * The findings on the analysis screen: findings.json by kind. The headline and the findings another
 * screen states are left out, so each is said once.
 */
export function useFindings(): UseFindings {
  const query = useFindingsQuery();
  const experiments = useExperimentsQuery();
  const index = useCaseIndexQuery();
  const { show, canShow } = useSelection();
  const ofKind = (kind: Finding['kind']) =>
    computed(() =>
      (query.data.value?.findings ?? []).filter(
        finding => finding.kind === kind && !STATED_ELSEWHERE.includes(finding.id)
      )
    );
  const risks = ofKind('risk');

  return {
    error: computed(() => query.error.value),
    risks: computed(() => {
      const [data, cases] = [experiments.data.value, index.data.value];
      return risks.value.map(finding => ({
        finding,
        other: data && cases ? otherExperimentOf(finding, data, cases) : undefined
      }));
    }),
    findings: ofKind('finding'),
    limitations: ofKind('limitation'),
    canOpen: finding => Boolean(finding.evidence && canShow(targetOf(finding.evidence))),
    open: finding => {
      const evidence = finding.evidence;
      if (!evidence) {
        return;
      }
      const [target, chosen] = [targetOf(evidence), selectionOf(evidence)];
      show(target, { ...chosen, status: chosen.status ?? EVIDENCE_DEFAULTS[target]?.status });
    }
  };
}

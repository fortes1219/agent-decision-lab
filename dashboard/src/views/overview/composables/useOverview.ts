import { computed, type ComputedRef } from 'vue';
import { selectionOf, useSelection } from '@/composables/useSelection';
import { useFindingsQuery } from '@/queries/use-findings-query';
import type { Finding } from '@/service/api/data';
import type { AppError } from '@/service/error';

export interface UseOverview {
  error: ComputedRef<AppError | null>;
  /** The main comparison, shown first. */
  headline: ComputedRef<Finding | undefined>;
  /** The cost to keep in mind, right under it. */
  risks: ComputedRef<Finding[]>;
  findings: ComputedRef<Finding[]>;
  limitations: ComputedRef<Finding[]>;
  /** Whether a finding's evidence is in a section on the page. */
  canOpen: (finding: Finding) => boolean;
  /** Scrolls to a finding's evidence with the selection that shows it. */
  open: (finding: Finding) => void;
}

/** The summary: findings.json grouped by kind; case entries belong to the cases section. */
export function useOverview(): UseOverview {
  const query = useFindingsQuery();
  const { show, canShow } = useSelection();
  const ofKind = (kind: Finding['kind']) =>
    computed(() => (query.data.value?.findings ?? []).filter(finding => finding.kind === kind));
  const headlines = ofKind('headline');

  return {
    error: computed(() => query.error.value),
    headline: computed(() => headlines.value[0]),
    risks: ofKind('risk'),
    findings: ofKind('finding'),
    limitations: ofKind('limitation'),
    canOpen: finding => Boolean(finding.evidence && canShow(finding.evidence.section)),
    open: finding => {
      const evidence = finding.evidence;
      return evidence && show(evidence.section, selectionOf(evidence));
    }
  };
}

import type { PageSection } from '@/constants';
import type { Section } from '@/service/schema/findings';
import type { Selection } from '@/service/schema/selection';

export const EVIDENCE_LABEL = '看證據';

/**
 * Findings another screen already states in its own words: the format gap by the whole results, the
 * generated data by the guide's limits line. Each is shown once, so these stay out of the list here.
 * The headline is a kind of its own and is never listed. They are ids from findings.json; a test
 * checks each one is there.
 */
export const STATED_ELSEWHERE = ['format-vs-decision', 'generated-data'];

export const FINDINGS_TEXT = {
  title: '研究發現與限制',
  otherExperiment: '另一批實驗'
};

export const OTHER_EXPERIMENT_TEXT = {
  count: '題的重訓比較；下面的',
  subset: '題是其中仍需追問的子集，',
  notMain: (main: string) => `不是主實驗 ${main} 的退化。`
};

/** Evidence the findings name by a section that now lives elsewhere: items are listed in the test library. */
export const EVIDENCE_TARGETS: Partial<Record<Section, PageSection>> = { cases: 'caselist' };

/** What evidence leaves unsaid in the section it opens: the test library then lists every item, not its default status. */
export const EVIDENCE_DEFAULTS: Partial<Record<PageSection, Selection>> = { caselist: { status: 'all' } };

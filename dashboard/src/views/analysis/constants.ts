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

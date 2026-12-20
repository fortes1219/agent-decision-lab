import { EXACT_VERDICTS } from '@/constants';
import { labelOf, rowOf, runViewOf, sentencesOf } from '@/composables/decision';
import type { Call, CaseDetail, CaseIndex, Guide, IndexItem, Manifest, RunDetail, Version } from '@/service/api/data';
import { MissingInfoSchema, type Split, type Status } from '@/service/schema/common';
import { refOf } from '@/service/ref';
import { KIND_TITLES, MISSING_TITLE_LABELS, MIXED_VERDICT, SCORE_LABELS } from '../constants';

/**
 * How the guide reads the exported files (spec 4.1): the training item it teaches with, the test
 * item it examines with, the base model's and the fine-tuned versions' decisions on that item, and
 * the items the scoring opens.
 */

/** A split's item count, from the manifest, with its place. */
export function countOf(manifest: Manifest, split: Split) {
  const found = manifest.datasets.find(entry => entry.split === split);
  return found && { value: found.count, ref: refOf('manifest.json', ['datasets', 'split', split], 'count') };
}

/** The training item the guide teaches with: its question, its gold answer in plain words and the note. */
export const teachingOf = (guide: Guide) => ({
  itemId: guide.teaching.example.item_id,
  prompt: guide.teaching.example.prompt,
  gold: sentencesOf(guide.teaching.example.gold),
  note: guide.teaching.note
});

/** The test item's title; a clarify item names what was left out once the gold is read. */
const titleOf = (item: IndexItem, gold: Call[]) =>
  KIND_TITLES[item.kind](
    gold.flatMap(call => call.missing ?? []).map(missing => labelOf(MissingInfoSchema, MISSING_TITLE_LABELS, missing))
  );

/** What the scoring opens: one item of a comparison at a seed, with its status for the list's filter. */
const targetOf = (comparison: string, item: IndexItem, seed: number | null, status: Status) => ({
  comparison,
  split: item.split,
  seed,
  status,
  itemId: item.item_id
});
export type ScoreTarget = ReturnType<typeof targetOf>;

/** Two runs decided the same when they failed the format the same way or made the same calls in any order. */
function answerOf(run: RunDetail) {
  const view = runViewOf(run);
  return (
    view.failure?.sentence ??
    run.normalized
      .map(call => JSON.stringify(call))
      .sort()
      .join('\n')
  );
}

/** The fine-tuned row's verdict: all versions right, all wrong, or some of each. */
const SHARES = [
  { verdict: EXACT_VERDICTS.true, holds: (correct: number, total: number) => correct === total },
  { verdict: EXACT_VERDICTS.false, holds: (correct: number) => correct === 0 },
  { verdict: MIXED_VERDICT, holds: () => true }
];

/** What the fine-tuned row can say: not every version's output read yet, one shared answer, or several. */
const STATES = [
  { state: 'loading', holds: (facts: { loaded: number; total: number; same: boolean }) => facts.loaded < facts.total },
  { state: 'same', holds: (facts: { same: boolean }) => facts.same },
  { state: 'different', holds: () => true }
] as const;

const stateOf = (facts: { loaded: number; total: number; same: boolean }) =>
  STATES.find(entry => entry.holds(facts))?.state ?? 'different';

const verdictOf = (correct: number, total: number) =>
  SHARES.find(entry => entry.holds(correct, total))?.verdict ?? MIXED_VERDICT;

/** The runs of the item's detail among these, in their order; none while the detail is not read. */
const runsOf = (runIds: string[], detail?: CaseDetail) =>
  runIds.flatMap(runId => {
    const run = detail?.runs[runId];
    return run ? [run] : [];
  });

/**
 * The versions' decisions on the item: verdicts from the index at once, answers once the detail is
 * read. Only versions whose output is read are compared; the others are counted, not guessed.
 */
function tunedOf(versions: Version[], item: IndexItem, detail?: CaseDetail) {
  const runs = runsOf(
    versions.map(version => version.run),
    detail
  );
  const correct = versions.filter(version => item.runs[version.run]?.exact).length;
  const facts = {
    total: versions.length,
    loaded: runs.length,
    correct,
    same: runs.length === versions.length && new Set(runs.map(answerOf)).size === 1
  };
  const [first] = runs;
  return {
    ...facts,
    state: stateOf(facts),
    verdict: verdictOf(correct, versions.length),
    view: first && runViewOf(first)
  };
}

/** An item of the showcase's split by its id. */
const itemOf = (index: CaseIndex, id: string) =>
  index.items.find(candidate => candidate.split === index.showcase.split && candidate.item_id === id);

/** The test item the guide examines with: the case index's featured item, at its version. */
export const featuredOf = (index: CaseIndex) => itemOf(index, index.showcase.featured.item_id);

/** A showcase item with its row at the seed the case index names, and where its scoring button goes. */
function showcaseRowOf(index: CaseIndex, pick: { item_id: string; seed: number | null }) {
  const item = itemOf(index, pick.item_id);
  const row = item && rowOf(item, index.showcase.comparison, pick.seed);
  return item && row
    ? { item, row, target: targetOf(index.showcase.comparison, item, pick.seed, row.status) }
    : undefined;
}

/** What only the detail tells: the question, the gold answer, and a clarify title's missing information. */
const readOf = (item: IndexItem, detail?: CaseDetail) => ({
  title: titleOf(item, detail?.gold ?? []),
  prompt: detail?.prompt,
  gold: detail && sentencesOf(detail.gold)
});

/** The base model's verdict from the index at once, and its decision once the detail is read. */
function baselineOf(item: IndexItem, runId: string, detail?: CaseDetail) {
  const right = Boolean(item.runs[runId]?.exact);
  const [run] = runsOf([runId], detail);
  return { right, verdict: right ? EXACT_VERDICTS.true : EXACT_VERDICTS.false, view: run && runViewOf(run) };
}

/**
 * The test item, its gold answer, the base model's decision and the versions' decisions, and where
 * its scoring button goes. Undefined when the index has no row for the featured item.
 */
export function examOf(index: CaseIndex, guide: Guide, detail?: CaseDetail) {
  const found = showcaseRowOf(index, index.showcase.featured);
  if (!found) {
    return undefined;
  }
  const { item, row, target } = found;
  const baseline = baselineOf(item, row.baseline_run, detail);
  return {
    itemId: item.item_id,
    ...readOf(item, detail),
    baseline,
    tuned: tunedOf(guide.versions, item, detail),
    scoreLabel: baseline.right ? SCORE_LABELS.right : SCORE_LABELS.wrong,
    target
  };
}
export type Exam = NonNullable<ReturnType<typeof examOf>>;

/** The regressed item the guide offers next to the scoring button, at the seed the case index names. */
export const regressedOf = (index: CaseIndex) => showcaseRowOf(index, index.showcase.regressed)?.target;

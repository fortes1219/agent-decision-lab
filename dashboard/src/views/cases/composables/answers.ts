import { DOC_TYPE_LABELS, EXACT_VERDICTS, MARKET_FIELD_LABELS, MISSING_ASK_LABELS } from '@/constants';
import { labelOf, runViewOf, sentencesOf, type DecisionSide } from '@/composables/decision';
import type {
  Call,
  CaseDetail,
  CaseIndex,
  Experiments,
  Guide,
  IndexItem,
  PairDetail,
  RunDetail
} from '@/service/api/data';
import { DocTypeSchema, MarketFieldSchema, MissingInfoSchema } from '@/service/schema/common';
import { ANSWER_TEXT, ARGUMENT_NAMES, SIDE_NAMES, VERSION_MODES, WHY_TEXT } from '../constants';

/**
 * What the scoring says about each side in plain words (spec 4.7, 逐題評分): who answered, what it
 * did, and one sentence on why it scored what it did; the versions to switch between; and the
 * training item paired with the guide's test item.
 */

/** An argument's value in plain words; a missing value is named, never shown as null. */
const VALUES: Record<(typeof ARGUMENT_NAMES)[number]['field'], (call: Call) => string> = {
  company: call => call.company ?? '',
  field: call => (call.field === null ? '' : labelOf(MarketFieldSchema, MARKET_FIELD_LABELS, call.field)),
  doc_type: call => (call.doc_type === null ? '' : labelOf(DocTypeSchema, DOC_TYPE_LABELS, call.doc_type)),
  missing: call =>
    (call.missing ?? []).map(missing => labelOf(MissingInfoSchema, MISSING_ASK_LABELS, missing)).join('、')
};

const valueOf = (field: (typeof ARGUMENT_NAMES)[number]['field'], call: Call | null) =>
  (call && VALUES[field](call)) || WHY_TEXT.empty;

/** "應該是 X，模型填了 Y" for each field the scorer found different, in the order the call is written. */
const fragmentsOf = (pair: PairDetail) =>
  ARGUMENT_NAMES.filter(argument => pair.different_fields.includes(argument.field)).map(argument =>
    WHY_TEXT.field(argument.name, valueOf(argument.field, pair.gold), valueOf(argument.field, pair.prediction))
  );

const sentenceOf = (call: Call | null) => (call ? sentencesOf([call]) : '');

/** Each pairing rule's sentence, first match wins; a pair that matches in full says nothing. */
const PAIR_SENTENCES: { holds: (pair: PairDetail) => boolean; say: (pair: PairDetail) => string }[] = [
  { holds: pair => pair.rule === 'format_error', say: () => WHY_TEXT.format },
  { holds: pair => pair.rule === 'missed', say: pair => WHY_TEXT.missed(sentenceOf(pair.gold)) },
  { holds: pair => pair.rule === 'extra', say: pair => WHY_TEXT.extra(sentenceOf(pair.prediction)) },
  {
    holds: pair => pair.gold?.action !== pair.prediction?.action,
    say: pair => WHY_TEXT.action(sentenceOf(pair.gold), sentenceOf(pair.prediction))
  },
  { holds: pair => pair.different_fields.length > 0, say: pair => WHY_TEXT.argument(fragmentsOf(pair).join('；')) }
];

const pairSentenceOf = (pair: PairDetail) => PAIR_SENTENCES.find(entry => entry.holds(pair))?.say(pair);

/**
 * Why a run scored what it did, from the scorer's pairing: an output that failed the format says
 * so; otherwise one clause per pair that went wrong, or that everything matched.
 */
export function whyOf(run: RunDetail) {
  const failure = runViewOf(run).failure;
  if (failure) {
    return WHY_TEXT.failed(failure.sentence);
  }
  const clauses = run.pairs.map(pairSentenceOf).filter((clause): clause is string => Boolean(clause));
  return clauses.length ? clauses.join('。') : WHY_TEXT.match;
}

/**
 * A side's plain name: on the 2×2 grid the base model's row is the original model and the other
 * row is the fine-tuned one; another experiment keeps its cell's name.
 */
export function plainNameOf(experiments: Experiments, side: DecisionSide) {
  const rowIndex = experiments.grid.rows.findIndex(row => row.label === side.model);
  return SIDE_NAMES[rowIndex] ?? side.model;
}

/** Both sides as the scoring shows them: the plain name, the verdict, what it did and why. */
export const answersOf = (experiments: Experiments, sides: DecisionSide[], detail?: CaseDetail) =>
  sides.map(side => {
    const run = detail?.runs[side.run];
    return {
      id: side.id,
      name: plainNameOf(experiments, side),
      verdict: side.verdict,
      view: side.detail,
      why: run && whyOf(run)
    };
  });
export type Answer = ReturnType<typeof answersOf>[number];

/** How a version switch acts on this item: both columns when the left side has a run per version. */
export function versionModeOf(item: IndexItem, comparison: string) {
  const baselines = new Set(item.comparisons.filter(row => row.comparison === comparison).map(row => row.baseline_run));
  return baselines.size > 1 ? VERSION_MODES.both : VERSION_MODES.candidate;
}

/** The guide's version names by seed, when every seed of the comparison has one. */
function namedSeedsOf(guide: Guide, seeds: (number | null)[]) {
  const named = seeds.flatMap(seed => guide.versions.filter(version => version.seed === seed));
  return named.length === seeds.length ? named : [];
}

/** One version's button, or none when the item has no row or outcome at that version. */
function buttonOf(item: IndexItem, comparison: string, seed: number | null, version: Guide['versions'][number]) {
  const row = item.comparisons.find(entry => entry.comparison === comparison && entry.seed === version.seed);
  const outcome = row && item.runs[row.candidate_run];
  if (!row || !outcome) {
    return [];
  }
  const name = ANSWER_TEXT.version(version.name);
  const verdict = EXACT_VERDICTS[outcome.exact ? 'true' : 'false'];
  const label = versionModeOf(item, comparison).label(name, verdict.score);
  return [{ seed: version.seed, name, label, run: row.candidate_run, verdict, current: version.seed === seed }];
}

/**
 * The version buttons: one per version, each with this item's verdict at that version. None for a
 * comparison with a single run or seeds the guide does not name.
 */
export function versionsOf(
  guide: Guide,
  item: IndexItem,
  comparison: string,
  seeds: (number | null)[],
  seed: number | null
) {
  const named = namedSeedsOf(guide, seeds);
  return named.length > 1 ? named.flatMap(version => buttonOf(item, comparison, seed, version)) : [];
}
export type VersionButton = ReturnType<typeof versionsOf>[number];

/** Two runs decided the same when they failed the format the same way or made the same calls in any order. */
const decisionOf = (run: RunDetail) =>
  runViewOf(run).failure?.sentence ??
  run.normalized
    .map(call => JSON.stringify(call))
    .sort()
    .join('\n');

/**
 * Each version's decision side by side, shown only when the versions decided differently. Undefined
 * until every version's output is read.
 */
export function versionDecisionsOf(versions: VersionButton[], detail?: CaseDetail) {
  const read = versions.flatMap(version => {
    const output = detail?.runs[version.run];
    return output ? [{ ...version, output, view: runViewOf(output) }] : [];
  });
  if (versions.length <= 1 || read.length < versions.length) {
    return undefined;
  }
  return new Set(read.map(entry => decisionOf(entry.output))).size > 1 ? read : [];
}

/** The guide's training item, shown beside the guide's test item in the guide's comparison only. */
export function pairedOf(guide: Guide, index: CaseIndex, item: IndexItem, comparison: string) {
  const featured = index.showcase.featured.item_id === item.item_id && index.showcase.comparison === comparison;
  const example = guide.teaching.example;
  return featured
    ? { itemId: example.item_id, prompt: example.prompt, gold: sentencesOf(example.gold), against: item.key }
    : undefined;
}
export type Paired = NonNullable<ReturnType<typeof pairedOf>>;

/**
 * The guide's item shortcuts (spec 4.7): chosen on the guide's comparison to cover each status, so
 * only shown there; each marks whether it is the item shown.
 */
export const shortcutsOf = (guide: Guide, index: CaseIndex, comparison: string, itemId?: string) =>
  index.showcase.comparison === comparison
    ? guide.shortcuts.map(shortcut => ({ ...shortcut, current: shortcut.item_id === itemId }))
    : [];

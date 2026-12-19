import { STATUS_STYLES } from '@/constants';
import { labelOf, pairOf, rowOf, sentencesOf, writtenCallOf, type DecisionSide } from '@/composables/decision';
import type { Call, CaseDetail, Experiments, IndexItem } from '@/service/api/data';
import { MissingInfoSchema, type Kind } from '@/service/schema/common';
import { KIND_TITLES, MISSING_TITLE_LABELS, STATUS_SENTENCES, VALIDITY_SENTENCES } from '../constants';

const missingOf = (calls: Call[]) => calls.flatMap(call => call.missing ?? []);

/** The first screen's title for this item; a clarify item names what was left out once the gold is read. */
const titleOf = (kind: Kind, gold: Call[]) =>
  KIND_TITLES[kind](missingOf(gold).map(missing => labelOf(MissingInfoSchema, MISSING_TITLE_LABELS, missing)));

/** What only the detail tells: the question, the gold answer, and a clarify title's missing information. */
const readOf = (item: IndexItem, detail?: CaseDetail) => ({
  title: titleOf(item.kind, detail?.gold ?? []),
  prompt: detail?.prompt,
  gold: detail && { sentence: sentencesOf(detail.gold), calls: detail.gold.map(call => writtenCallOf(call)) }
});

/** Which sides' outputs did not pass the schema, in one sentence. */
function validityOf(sides: DecisionSide[]) {
  const invalid = sides.filter(side => !side.valid);
  return invalid.length ? invalid.map(side => VALIDITY_SENTENCES.invalid(side.id)).join('') : VALIDITY_SENTENCES.all;
}

/**
 * One item's two decisions for a comparison at a seed: the question, the gold answer, each side's
 * decision and verdict, and the pair's outcome. Verdicts come from the index at once; what each side
 * decided comes from the detail, so it is absent until that item's detail is loaded.
 */
export function decisionOf(
  experiments: Experiments,
  comparison: string,
  item: IndexItem,
  seed: number | null,
  detail?: CaseDetail
) {
  const row = rowOf(item, comparison, seed);
  if (!row) {
    return undefined;
  }
  const pair = pairOf(experiments, row, item, detail);
  if (!pair) {
    return undefined;
  }
  const sides = [pair.baseline, pair.candidate];
  return {
    comparison,
    itemId: item.item_id,
    split: item.split,
    seed,
    summary: item.summary,
    ...readOf(item, detail),
    sides,
    status: row.status,
    style: STATUS_STYLES[row.status],
    outcome: STATUS_SENTENCES[row.status](pair.baseline.model, pair.candidate.model),
    validity: validityOf(sides)
  };
}
export type Decision = NonNullable<ReturnType<typeof decisionOf>>;

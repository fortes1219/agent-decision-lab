import { sentencesOf } from '@/composables/decision';
import { EXACT_VERDICTS } from '@/constants';
import { formatCount } from '@/format';
import type { CaseDetail } from '@/service/api/data';
import { ERROR_TAG_LABELS, REWRITE_LEVELS, REWRITE_TEXT, SLICE_LABELS } from '../constants';

type RewriteItem = NonNullable<CaseDetail['rewrites']>;
type Rewrite = RewriteItem['rewrites'][number];
type RewriteRun = Rewrite['base'];

/** What a model did with a wording, in plain words; an unreadable output and no call each say so. */
const RUN_SENTENCES: { holds: (run: RewriteRun) => boolean; sentence: (run: RewriteRun) => string }[] = [
  { holds: run => !run.valid, sentence: () => REWRITE_TEXT.failed },
  { holds: run => run.calls.length === 0, sentence: () => REWRITE_TEXT.none }
];

const runSentenceOf = (run: RewriteRun) =>
  RUN_SENTENCES.find(rule => rule.holds(run))?.sentence(run) ?? sentencesOf(run.calls);

const reproducedNoteOf = (rewrite: Rewrite) =>
  [rewrite.base.reproduced, rewrite.ft.reproduced].every(Boolean)
    ? REWRITE_TEXT.reproduced
    : REWRITE_TEXT.notReproduced;

/** The reproduction note of a wording worded as the original: whether both models gave their stored output again. */
const reproductionOf = (rewrite: Rewrite) => (rewrite.same_as_original ? reproducedNoteOf(rewrite) : undefined);

const sidesOf = (rewrite: Rewrite, setting: RewriteItem['setting']) =>
  (['base', 'ft'] as const).map(side => ({
    side,
    name: setting[side].name,
    sentence: runSentenceOf(rewrite[side]),
    verdict: EXACT_VERDICTS[rewrite[side].exact ? 'true' : 'false']
  }));

const sliceOf = (item: RewriteItem) =>
  item.slice
    ? {
        line: REWRITE_TEXT.sliceLine(
          SLICE_LABELS[item.slice.id],
          formatCount(item.slice.train_count),
          item.setting.ft.name,
          formatCount(item.slice.test_exact),
          formatCount(item.slice.test_total)
        ),
        source: REWRITE_TEXT.sliceSource(item.setting.ft.name, item.setting.slice_environment)
      }
    : undefined;

/** The rewrite section of one item: its wordings with both models' measured answers, the setting and the slice. */
export function rewriteViewOf(item: RewriteItem) {
  return {
    tag: REWRITE_TEXT.tag(ERROR_TAG_LABELS[item.tag]),
    key: item.key,
    rewrites: item.rewrites.map(rewrite => ({
      level: rewrite.level,
      badge: REWRITE_LEVELS[rewrite.level],
      prompt: rewrite.prompt,
      same: rewrite.same_as_original,
      reproduction: reproductionOf(rewrite),
      expected: sentencesOf(rewrite.expected),
      sides: sidesOf(rewrite, item.setting)
    })),
    setting: REWRITE_TEXT.settingLine(item.setting.environment, item.setting.image),
    models: (['base', 'ft'] as const).map(side =>
      REWRITE_TEXT.modelLine(item.setting[side].name, item.setting[side].gguf)
    ),
    slice: sliceOf(item)
  };
}
export type RewriteView = ReturnType<typeof rewriteViewOf>;

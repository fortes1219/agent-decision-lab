import type { Kind, MissingInfo } from '@/service/schema/common';

/**
 * The guide's words (spec 4.1). The guide says only "the base model", "fine-tuned" and the versions'
 * names; group letters, run ids and seeds stay in the scoring's technical details (spec section 2, rule 7).
 */
export const GUIDE_TEXT = {
  introTrain: '用 ',
  introTest: ' 道訓練題教模型四種動作：查行情、找文件、追問、判定超出範圍；再用另外 ',
  introEnd: ' 道測試題考它。只評分模型選的動作，不會真的去查股價。',
  teachingStep: '01 訓練時教過的例子',
  teachingSplit: '訓練題 · ',
  examStep: '02 換一道題考模型',
  examSplit: '測試題 · ',
  oneOf: ' 題之一',
  teachingGold: '教給模型的標準答案',
  gold: '標準答案',
  baseline: '原始模型',
  tuned: '微調後',
  loading: '讀取這題的輸出…',
  regressed: '看微調後退步的例子',
  compare: '比較不同答案',
  toExamples: '看全部訓練題與標準答案'
};

/** The fine-tuned row by what can be said about its versions (spec 4.1, item 3). */
export const TUNED_TEXT = {
  loading: (loaded: number, total: number) => `已載入 ${loaded} / ${total} 個版本的輸出`,
  same: (total: number) => `${total} 個版本相同`,
  different: (correct: number, total: number) => `${total} 個版本中有 ${correct} 個答對`
};

/** The fine-tuned row's badge when some versions are right and some wrong. */
export const MIXED_VERDICT = {
  label: '版本間不一致',
  icon: 'i-lucide-split',
  color: 'neutral',
  score: '各版本得分不同',
  panel: 'bg-elevated/50'
} as const;

/** The scoring button asks why the base model lost the point, or how the scoring works when it did not. */
export const SCORE_LABELS = { wrong: '為什麼得 0 分？', right: '怎麼評分？' };

/** The whole test set under the two cards (spec 4.1, item 4). */
export const WHOLE_TEXT = {
  step: '03 換成整份考卷，進步了多少？',
  question: ' 道測試題，完全答對的比例',
  baseline: '原始模型',
  tunedBefore: '微調後（',
  tunedAfter: ' 個版本平均）',
  diff: '差值',
  diffNote: '（微調後平均減原始模型）',
  toResults: '看整體結果'
};

/** The limits line (spec 4.1, item 5): the split's name and the version come from the data. */
export const LIMITS_TEXT = { version: '實驗版本 ' };

/** The guide's title by the test item's kind; a clarify item names what the user left out. */
export const KIND_TITLES: Record<Kind, (missing: string[]) => string> = {
  single: () => '使用者問了一件事，模型會選對工具和參數嗎？',
  multi: () => '一句話問了好幾件事，模型會把每一件都做到嗎？',
  clarify: missing =>
    missing.length ? `沒說${missing.join('、')}，模型會先問清楚嗎？` : '使用者沒把話說清楚，模型會先問清楚嗎？',
  out_of_scope: () => '這個問題不在服務範圍內，模型分得出來嗎？'
};

/** Used when the test item cannot be found: the question every item asks. */
export const GENERIC_TITLE = '這個金融問題，模型該採取什麼動作？';

/** What the user left out, as the title says it. */
export const MISSING_TITLE_LABELS: Record<MissingInfo, string> = {
  company: '是哪家公司',
  time_range: '要查哪段時間',
  metric: '要看哪項數據'
};

/** The base model in graphite, the fine-tuned average in indigo, both light enough for the dark strip (spec section 7). */
export const BAR_INDICATORS = ['bg-slate-300', 'bg-brand-400'];

/** The bars' empty track on the dark strip. */
export const BAR_TRACK = 'bg-white/15';

/** One model's row under the test item; its background comes from the verdict. */
export const ROW_FRAME = 'space-y-1 rounded-lg p-4';

/** The two cards side by side from the wide breakpoint, about 1 to 1.1 (spec section 7). */
export const GUIDE_GRID = 'grid gap-4 wide:grid-cols-[1fr_1.1fr]';

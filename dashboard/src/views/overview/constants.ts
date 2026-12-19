import { LABELLED_NOTE } from '@/constants';
import type { Kind, MissingInfo, Status } from '@/service/schema/common';

export const EVIDENCE_LABEL = '看證據';

/**
 * Findings the first screen already states in its own words: the headline by the whole-test-set
 * card, these by the card and the limits line. Each is shown once, so these stay out of the list
 * below. They are ids from findings.json; a test checks each one is there.
 */
export const FIRST_SCREEN_FINDING_IDS = ['format-vs-decision', 'generated-data'];

export const OVERVIEW_TEXT = {
  /** Under the title: what the model is asked to do, and that no market data is fetched. */
  task: '給模型一句金融問題，看它選對下一步沒有：查行情、查文件、追問，或判定超出範圍。只評分決策，不會真的去查股價。',
  pair: '同一道題，兩種決策',
  gold: '標準答案',
  rawOutput: '原始輸出',
  loading: '讀取這題的輸出…',
  notFound: (item: string) => `找不到題目 ${item}：它不在這組比較所選的 seed 裡。請從選單另選一題。`,
  scoring: '查看這題怎麼評分',
  regressedCase: '代價：同一組比較裡退步的一題',
  otherExperiment: '另一批實驗',
  wholeSet: '全測試集',
  wholeSetQuestion: (count: string) => `${count} 題中，有多少題完全答對？`,
  formatGap: '格式合規，決策仍可能出錯',
  toGrid: '查看四組對照實驗'
};

/** The first screen's title by the shown item's kind; a clarify item names what the user left out. */
export const KIND_TITLES: Record<Kind, (missing: string[]) => string> = {
  single: () => '使用者問了一件事，模型會選對工具和參數嗎？',
  multi: () => '一句話問了好幾件事，模型會把每一件都做到嗎？',
  clarify: missing =>
    missing.length ? `使用者沒說${missing.join('、')}，模型會先問清楚嗎？` : '使用者沒把話說清楚，模型會先問清楚嗎？',
  out_of_scope: () => '這個問題不在服務範圍內，模型分得出來嗎？'
};

/** Used when the item cannot be found: the question every item asks. */
export const GENERIC_TITLE = '這個金融問題，模型該採取什麼動作？';

/** What the user left out, as the title says it. */
export const MISSING_TITLE_LABELS: Record<MissingInfo, string> = {
  company: '是哪家公司',
  time_range: '要查哪段時間',
  metric: '要看哪項數據'
};

/** The pair's outcome in one sentence; the model names are quoted so Chinese and English names both read. */
export const STATUS_SENTENCES: Record<Status, (baseline: string, candidate: string) => string> = {
  improved: (_, candidate) => `只有「${candidate}」選對下一步。`,
  regressed: (baseline, candidate) => `「${baseline}」選對了，「${candidate}」反而選錯。`,
  both_right: () => '兩邊都選對下一步。',
  both_wrong: () => '兩邊都沒選對下一步。'
};

/** The switcher's groups after the showcase items, in this order. */
export const STATUS_ORDER: Status[] = ['improved', 'regressed', 'both_right', 'both_wrong'];

export const SHOWCASE_GROUP = '展示題';

export const VALIDITY_SENTENCES = {
  all: '兩份輸出都符合 Schema。',
  invalid: (name: string) => `${name} 的輸出不符合 Schema。`
};

/** The limits line (spec 4.1, item 5): the split's name comes from the data, the rest is fixed. */
export const LIMITS = {
  labelled: LABELLED_NOTE,
  interval: '信賴區間只反映測試題抽樣的不確定性'
};

/** One side's panel; its background comes from the verdict. */
export const SIDE_CLASS = 'space-y-2 rounded-lg p-4';

/** The base model in graphite, the fine-tuned one in the primary teal (spec section 7). */
export const BAR_COLORS = ['neutral', 'primary'] as const;

export const WHOLE_SET_TEXT = {
  question: ' 題中，有多少題完全答對？',
  sameSetting: (setting: string) => `兩組都是「${setting}」、同一份提示詞。`,
  ranOnce: '跑',
  times: '次，',
  averages: '取',
  seeds: '個訓練 seed 的平均。',
  interval: '差值的 95% 信賴區間為',
  to: '至',
  end: '。'
};

export const FORMAT_GAP_TEXT = {
  valid: '組符合 Schema',
  exact: '組整題完全命中',
  gapBefore: '其中有',
  gapAfter: '題格式合規，卻選錯動作或參數。'
};

export const OTHER_EXPERIMENT_TEXT = {
  count: '題的重訓比較；下面的',
  subset: '題是其中仍需追問的子集，',
  notMain: (main: string) => `不是主實驗 ${main} 的退化。`
};

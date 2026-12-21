import { z } from 'zod';
import type { AppErrorSource } from '@/service/error';
import type {
  Action,
  CallArgument,
  Direction,
  DocType,
  MarketField,
  MatrixColumn,
  MatrixRow,
  Metric,
  MissingInfo,
  Split,
  Status,
  Verdict
} from '@/service/schema/common';
import { SectionSchema } from '@/service/schema/findings';
import type { HumanReview } from '@/service/schema/runs';

/** The page shows one screen at a time; the hash names it (spec section 3). */
export const ScreenSchema = z.enum(['playground', 'overview', 'examples', 'tests', 'cases', 'results', 'analysis']);
export type Screen = z.infer<typeof ScreenSchema>;

/**
 * The screens built so far, in menu order. The menu and every link list only these, so no link
 * leads to a screen with nothing on it.
 */
export const ShownScreenSchema = ScreenSchema.extract([
  'playground',
  'overview',
  'examples',
  'tests',
  'cases',
  'results',
  'analysis'
]);
export type ShownScreen = z.infer<typeof ShownScreenSchema>;

/**
 * The screen without a hash, or with a hash that names no shown screen. The live comparison comes
 * first in the menu, but without an invite it has no input box, so a bare address opens the guide.
 */
export const FIRST_SCREEN: ShownScreen = 'overview';

/** The top menu's labels. */
export const SCREEN_LABELS: Record<Screen, string> = {
  playground: '即時判斷',
  overview: '實驗導覽',
  examples: '訓練題庫',
  tests: '測試題庫',
  cases: '逐題評分',
  results: '整體結果',
  analysis: '深入分析'
};

/**
 * The page's sections: the ones a finding's evidence can name, and the training examples, which no
 * finding points to.
 */
export const PageSectionSchema = z.enum([...SectionSchema.options, 'examples', 'caselist']);
export type PageSection = z.infer<typeof PageSectionSchema>;

/** The screen each section is on; the deeper analyses share one screen. */
export const SCREEN_OF: Record<PageSection, Screen> = {
  overview: 'overview',
  examples: 'examples',
  grid: 'results',
  confusion: 'analysis',
  training: 'analysis',
  ablation: 'analysis',
  resources: 'analysis',
  cases: 'cases',
  playground: 'playground',
  config: 'analysis',
  caselist: 'tests'
};

/**
 * The sections built so far, in page order. A screen shows only these, and every link to a section
 * checks this list, so no link leads to a heading with nothing under it (spec section 3).
 */
export const ShownSectionSchema = PageSectionSchema.extract([
  'overview',
  'examples',
  'grid',
  'ablation',
  'confusion',
  'training',
  'resources',
  'caselist',
  'playground',
  'config',
  'cases'
]);
export type ShownSection = z.infer<typeof ShownSectionSchema>;

/** The id of each screen's heading, which takes the focus when the screen changes. */
export const SCREEN_TITLE_ID = 'screen-title';

/** Section headings, shown on a screen that holds more than one section. */
export const SECTION_LABELS: Record<PageSection, string> = {
  overview: '研究摘要',
  examples: '訓練題庫',
  grid: '2×2 對照',
  confusion: '混淆矩陣',
  training: '訓練曲線',
  ablation: '實驗對照',
  resources: '資源用量',
  cases: '逐題評分',
  playground: '即時判斷與執行紀錄',
  config: '設定與重現',
  caselist: '測試題庫'
};

/** How many characters of a commit or a SHA-256 the top bar shows; the full value is in its tooltip. */
export const SHORT_HASH_LENGTH = 7;

/** The run setting that names the base model, in runs.json. */
export const MODEL_NAME_FIELD = 'config.model.name';

/** The button that reads a file again after it failed. */
export const RETRY_LABEL = '重試';

/** The most times a failed read is retried. */
export const MAX_QUERY_RETRY = 2;

/** HTTP statuses from this one up are the server's fault and worth a retry. */
export const FIRST_SERVER_ERROR_STATUS = 500;

/** What the page says when a data file cannot be shown; never the error's own message or content. */
export const LOAD_ERROR_LABELS: Record<AppErrorSource, string> = {
  contract: '資料檔與頁面的格式不符，已停止顯示。',
  http: '讀不到資料檔。',
  network: '網路連線失敗，讀不到資料檔。',
  input: '要讀的資料不在清單裡。',
  unknown: '讀取資料時發生錯誤。'
};

/** Each metric's name on the page, what it counts (spec 4.2) and the unit of its denominator. */
export const METRIC_LABELS: Record<Metric, { name: string; definition: string; unit: string }> = {
  tool_call_set_exact_match: {
    name: '整題完全命中率',
    definition: '所有題目中，正規化後的工具與參數完全相符的比例。順序不影響結果，重複次數會影響。',
    unit: '題'
  },
  action_accuracy: {
    name: '動作正確率',
    definition: '配對後動作一致的數量，除以每題標準與預測動作數較大者的總和。',
    unit: '個動作'
  },
  argument_exact_match: {
    name: '參數完全命中率',
    definition: '只在動作相同的配對中，計算參數也完全正確的比例。',
    unit: '個配對'
  },
  macro_f1: {
    name: 'Macro F1',
    definition: '四種動作各自計算 F1，再取算術平均。',
    unit: '題'
  },
  clarify_recall: {
    name: '反問召回率',
    definition: '命中的反問動作數除以標準反問動作總數。',
    unit: '個反問動作'
  },
  false_tool_call_rate: {
    name: '誤選執行工具率',
    definition: '標準答案只包含反問或越界的題目中，模型選擇行情或文件工具的比例。',
    unit: '題'
  },
  json_validity: {
    name: '結構合規率',
    definition: '以 Pydantic 驗證完整 Decision，要求 JSON 可解析且符合 Schema。',
    unit: '題'
  }
};

export const DIRECTION_LABELS: Record<Direction, string> = {
  higher: '越高越好',
  lower: '越低越好'
};

/** How an interval reads (spec section 2): an interval touching zero confirms nothing. */
export const VERDICT_LABELS: Record<Verdict, string> = {
  improved: '改善',
  regressed: '退化',
  unconfirmed: '目前資料無法確認差異',
  not_applicable: '不適用'
};

export const SPLIT_LABELS: Record<Split, string> = {
  train: '訓練集',
  validation: '驗證集',
  test: '單輪測試',
  train_followup: '補充訓練集',
  validation_followup: '補充驗證集',
  test_followup: '補充問答'
};

/** The four decision actions as the page names them. */
export const ACTION_LABELS: Record<Action, string> = {
  market_data: '行情',
  retrieve: '文件',
  clarify: '反問',
  out_of_scope: '越界'
};

/** The decision matrix's rows: the gold action, or a predicted call the gold answer has no match for. */
export const MATRIX_ROW_LABELS: Record<MatrixRow, string> = { ...ACTION_LABELS, extra: '多出' };

/** The decision matrix's columns: the predicted action, a gold call left out, or an output that is not a decision. */
export const MATRIX_COLUMN_LABELS: Record<MatrixColumn, string> = {
  ...ACTION_LABELS,
  missed: '漏掉',
  format_error: '格式錯誤'
};

/** What a clarify asks for, as a decision's plain sentence says it. */
export const MISSING_ASK_LABELS: Record<MissingInfo, string> = {
  company: '指的是哪家公司',
  time_range: '要查的時間範圍',
  metric: '要看的數據'
};

export const MARKET_FIELD_LABELS: Record<MarketField, string> = {
  price: '股價',
  volume: '成交量',
  change: '漲跌'
};

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  financial_report: '財報',
  news: '新聞',
  research: '研究報告'
};

/** The arguments each action is written with, in order. */
export const ACTION_ARGUMENTS: Record<Action, CallArgument[]> = {
  market_data: ['company', 'field'],
  retrieve: ['company', 'doc_type'],
  clarify: ['missing'],
  out_of_scope: []
};

/** One call in plain words; the labels are already looked up. */
export const ACTION_SENTENCES: Record<
  Action,
  (args: { company: string; field: string; doc: string; asks: string }) => string
> = {
  market_data: ({ company, field }) => `查「${company}」的${field}`,
  /** A document search names no company when the question asks about the market as a whole. */
  retrieve: ({ company, doc }) => (company ? `找「${company}」的${doc}` : `找${doc}，不指定公司`),
  clarify: ({ asks }) => `先追問使用者${asks}`,
  out_of_scope: () => '判定問題超出服務範圍'
};

/** Joins the sentences of several calls. */
export const CALL_JOINER = '，並';

/** Why an output could not be read as a decision; the scorer counts it as no calls at all. */
export const FORMAT_FAILURES = {
  syntax: { sentence: '輸出不是合法的 JSON', note: '評分時視為沒有呼叫任何工具。' },
  schema: { sentence: 'JSON 不符合決策 Schema', note: '評分時視為沒有呼叫任何工具。' }
};

/** One side's verdict, by whether the whole item was exactly right. */
export const EXACT_VERDICTS = {
  true: { label: '完全命中', icon: 'i-lucide-check', color: 'success', score: '得 1 分', panel: 'bg-success/10' },
  false: { label: '決策錯誤', icon: 'i-lucide-x', color: 'error', score: '得 0 分', panel: 'bg-elevated/50' }
} as const;

/** Improved and regressed in blue and orange with an arrow; the rest neutral (spec section 7). */
export const STATUS_STYLES: Record<Status, { color: 'info' | 'warning' | 'neutral'; icon: string; label: string }> = {
  improved: { color: 'info', icon: 'i-lucide-arrow-up-right', label: '改善' },
  regressed: { color: 'warning', icon: 'i-lucide-arrow-down-right', label: '退化' },
  both_right: { color: 'neutral', icon: 'i-lucide-equal', label: '都對' },
  both_wrong: { color: 'neutral', icon: 'i-lucide-equal', label: '都錯' }
};

/** The dark bar is kept for the question alone, on the first screen and in the scoring (spec section 7). */
export const QUESTION_BAR_CLASS =
  'flex flex-col gap-2 rounded-lg bg-neutral-900 px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between dark:bg-neutral-800';

/** The first screen's scoring button: the way back focuses it when the scoring was opened from a link. */
export const FIRST_SCREEN_SCORE_ID = 'first-screen-score';

/** The item and seed menus, on the first screen and in the scoring. */
export const SWITCHER_TEXT = {
  item: '換一題',
  search: '搜尋題號或摘要',
  seed: '訓練 seed',
  seedOption: (seed: number) => `seed ${seed}`
};

/** Said wherever items or their labels are shown, by whether their split was checked by hand (runs.json). */
export const REVIEW_NOTES: Record<HumanReview, string> = {
  not_reviewed: '題目與標註由模型產生，尚未經人工複核',
  author_reviewed: '題目與標註由模型產生，已由作者逐題複核'
};

/** The note for a split, from its entry in runs.json; none while that is not read. */
export const reviewNoteOf = (
  entries: { split: Split; human_review: HumanReview }[] | undefined,
  split: Split | undefined
) => {
  const review = entries?.find(entry => entry.split === split)?.human_review;
  return review && REVIEW_NOTES[review];
};

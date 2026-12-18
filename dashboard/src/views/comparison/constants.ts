import type { Metric, Verdict } from '@/service/schema/common';

/** How an interval's reading is coloured (spec section 7): better blue, worse orange, the rest neutral. */
export const VERDICT_CLASSES: Record<Verdict, string> = {
  improved: 'text-blue-600 dark:text-blue-400',
  regressed: 'text-orange-600 dark:text-orange-400',
  unconfirmed: 'text-muted',
  not_applicable: 'text-muted'
};

export const VERDICT_ICONS: Record<Verdict, string> = {
  improved: 'i-lucide-arrow-up-right',
  regressed: 'i-lucide-arrow-down-right',
  unconfirmed: 'i-lucide-minus',
  not_applicable: 'i-lucide-minus'
};

/** The chart's colour for a point, the same meaning as the text colour. */
export const VERDICT_COLORS: Record<Verdict, string> = {
  improved: 'var(--color-blue-500)',
  regressed: 'var(--color-orange-500)',
  unconfirmed: 'var(--ui-text-muted)',
  not_applicable: 'var(--ui-text-muted)'
};

/**
 * A metric shown next to the selected one: invalid output counts as no tool call, so the false call
 * rate is read with the structure rate beside it (spec 4.2).
 */
export const COMPANION_METRICS: Partial<Record<Metric, Metric>> = {
  false_tool_call_rate: 'json_validity'
};

/** Metrics read per action as well: macro F1 averages four per-action F1 scores (spec 4.2). */
export const PER_CLASS_METRICS: Metric[] = ['macro_f1'];

/** The per-action rates, in column order. */
export const PER_CLASS_RATES = ['precision', 'recall', 'f1'] as const;

/** The run settings the grid lists as shared or changed: the model, decoding and inference. */
export const CONDITION_PREFIXES = ['config.model.', 'config.inference.', 'env.inference.'];

/** The diff chart's interval width, point radius and the room around the first and last comparison. */
export const DIFF_STROKE_WIDTH = 2;
export const DIFF_DOT_RADIUS = 5;
export const DIFF_AXIS_PADDING = 0.5;

/** The diff chart's height per comparison, and its margin for the labels. */
export const DIFF_ROW_HEIGHT = 44;
export const DIFF_CHART_PADDING = 48;

export const GRID_TEXT = {
  question: '改善來自格式限制還是微調？四組使用同一份單輪測試集。',
  metric: '指標',
  spread: '± 為訓練 seed 間的樣本標準差。',
  runs: '次',
  shared: '共用條件',
  changed: '因實驗設計而改變',
  prompt: '提示詞',
  definitions: '指標定義與分母',
  formatErrors: '格式診斷',
  formatColumns: {
    run: 'run',
    count: '題數',
    json_syntax_ok: 'JSON 可解析',
    schema_ok: '符合 Schema',
    unparseable: '無法解析',
    parseable_not_schema: '可解析但不符合 Schema',
    truncated: '截斷'
  },
  perClass: '逐類 Precision、Recall 與支持數',
  perClassColumns: {
    run: 'run',
    action: '動作',
    precision: 'Precision',
    recall: 'Recall',
    f1: 'F1',
    support: '支持數'
  },
  formatNote: '格式失敗分成無法解析與可解析但不符合 Schema；沒有停止原因紀錄的 run，截斷標為未記錄。'
};

export const DIFF_TEXT = {
  chart: '圖',
  table: '表',
  comparison: '比較',
  split: '測試集',
  diff: '觀測差值',
  interval: '95% 信賴區間',
  verdict: '判讀',
  regressed: '退化題數',
  improved: '改善題數',
  resamples: '有效重抽樣',
  zero: '零線',
  axis: '差值（pp）',
  open: '看逐題案例'
};

export const ABLATION_TEXT = {
  question: '每列的變動條件、資料集、觀測差值與區間；展開看變動的設定、其餘指標、原始輸出一致率與逐題連結。',
  changes: '變動的設定',
  field: '欄位',
  baseline: '基準',
  candidate: '候選',
  several: '多項條件同時改變',
  notes: '說明',
  metrics: '其餘指標',
  agreement: '原始輸出一致',
  items: '題',
  details: '展開條件與其餘指標',
  notRun: '未執行'
};

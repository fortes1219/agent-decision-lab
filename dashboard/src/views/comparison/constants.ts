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

/**
 * The run settings the results list, each by a plain name instead of its key in the run's files:
 * the model, decoding and inference, and the two the 2×2 changes. Other recorded fields, such as
 * token ids, timings and memory, are measurements, not settings, and are not listed.
 */
export const CONDITION_LABELS: Record<string, string> = {
  'config.model.name': '基礎模型',
  'config.model.revision': '模型的 commit',
  'env.inference.generation_config.transformers_version': '推論套件（Transformers）版本',
  'env.inference.generation_config.do_sample': '隨機抽樣',
  'env.inference.generation_config.num_beams': 'Beam 數',
  'env.inference.generation_config.repetition_penalty': '重複懲罰',
  'config.inference.max_new_tokens': '最多產生的 token 數',
  'config.inference.batch_size': '每批題數',
  'env.inference.constrained': '限制 JSON 格式',
  'env.inference.adapter': '微調權重'
};

/** The 2×2's layout: the row name and two cells side by side from md up; stacked, each cell under its column's name, below. */
export const GRID_LAYOUT = 'grid gap-3 md:grid-cols-[10rem_1fr_1fr] md:items-start';

/** The cells of the comparison in view, coloured in the 2×2 (spec 4.2). */
export const SELECTED_CELL_CLASS = 'rounded-md bg-primary/10 p-2 ring-1 ring-primary/40';

/** The version bars' track and fill. */
export const VERSION_BAR_UI = { base: 'bg-elevated', indicator: 'bg-primary' };

/** The diff chart's interval width, point radius and the room around the first and last comparison. */
export const DIFF_STROKE_WIDTH = 2;
export const DIFF_DOT_RADIUS = 5;
export const DIFF_AXIS_PADDING = 0.5;

/** The diff chart's height per comparison, and its margin for the labels. */
export const DIFF_ROW_HEIGHT = 56;

/** How far a comparison's name sits above its interval, and its size. */
export const DIFF_LABEL_OFFSET = 12;
export const DIFF_LABEL_SIZE = 12;

/** The room left and right of the plot, now that the names sit above the intervals. */
export const DIFF_CHART_INSET = 16;
export const DIFF_CHART_PADDING = 48;

export const RESULTS_TEXT = {
  version: (name: string) => `版本${name}`,
  title: '題考卷，微調後答對多少？',
  titleBefore: '同一份 ',
  baseline: '原始模型',
  average: '三個版本的平均',
  diff: '兩者相差',
  correct: '答對',
  of: '／',
  items: '題',
  minus: '−',
  versions: '三個版本各答對幾題',
  versionsNote: '三個版本重複考同一批題目，只有 ',
  versionsNoteAfter: ' 道不同的測試題；三次結果不是三倍的題數。',
  differing: '看同一題出現不同答案',
  toBaselineWrong: (count: string) => `看答錯的 ${count} 題`,
  toWrong: (version: string, count: string) => `看${version}答錯的 ${count} 題`,
  toChanged: (version: string, count: string) => `看${version}改善與退化的 ${count} 題`,
  gridTitle: '只規定格式，能讓模型答對嗎？',
  gridNote: '著色的兩格是上方比較的兩組。',
  diffTitle: '四組兩兩相比：差值與 95% 信賴區間，區間不碰零才算有差異。',
  validWrong: '格式合規卻選錯',
  validWrongUnit: '題',
  once: '測 1 次',
  shared: '四組共用同一份提示詞、模型與解碼設定，只改了：',
  details: '統計方法與實驗條件',
  detailsNote: '信賴區間、重抽樣次數、原始報表、表格代號與每次執行的條件。',
  method: '差值是兩組整題完全命中率相減。95% 信賴區間由同一批題目配對重抽樣求得，重抽 ',
  methodValid: ' 次，有效 ',
  methodAfter: ' 次；區間不含零才判定有差異。',
  report: '原始報表',
  codes: '表格代號'
};

export const GRID_TEXT = {
  metric: '指標',
  spread: '± 為三個版本間的樣本標準差。',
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
  question: '每列的變動條件、資料集、觀測差值與區間；展開看變動的設定、其餘指標與原始輸出一致率。',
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

/** Focusable from a script but not a stop on the Tab key: the chart takes the focus back on return. */
export const FOCUS_ONLY = -1;

/**
 * The ablation details open without the slide: a screen shown again replays a CSS animation, and the
 * slide would push the page after the router has put the scroll position back.
 */
export const ACCORDION_UI = { content: 'data-[state=open]:animate-none data-[state=closed]:animate-none' };

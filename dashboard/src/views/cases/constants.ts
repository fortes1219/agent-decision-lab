import type { RewriteLevel, SliceId } from '@/service/schema/cases';
import type { ErrorTag, Kind, Status } from '@/service/schema/common';
import type { Outcome } from '@/service/schema/selection';

export const SCORING_TEXT = {
  title: '這題怎麼評分',
  back: '回到上一個畫面',
  split: '資料集',
  comparison: '比較組',
  versus: '對',
  steps: '判定順序：解析 JSON → 驗證 Schema → 正規化參數 → 比對標準答案 → 整題計分。',
  gold: '標準答案',
  goldCalls: '標準答案的呼叫',
  check: '檢查',
  loading: '讀取這題的輸出…',
  rawJson: (side: string) => `展開 ${side} 的原始 JSON`,
  undetermined: '未能判定',
  zeroCalls: '無效輸出，視為零次呼叫',
  noCall: '沒有呼叫任何工具',
  parsed: '可解析',
  unparsed: '無法解析',
  schemaOk: '通過',
  schemaFail: '不通過',
  mismatch: (side: string, count: number) =>
    `${side}：${count} 組配對的動作與標準答案不同，這些配對不進入參數完全命中率的分母。`,
  seedsTitle: '同一題在每個訓練 seed 的結果',
  seedColumn: '訓練 seed',
  runColumn: 'run',
  verdictColumn: '判定',
  statusColumn: '狀態',
  seedsNote: (count: number) => `這 ${count} 次訓練用同一批題目，是同一題的 ${count} 次觀測，不是不同的題目。`,
  baselineOnce: (side: string) => `${side} 只推論一次，每個 seed 都和同一份 ${side} 結果比較。`,
  pointTitle: '這一分怎麼算',
  pointRule: '所有動作與參數都要符合標準答案，順序無關；多、少、重複或參數不符都算錯。',
  pointRate: '整題完全命中率 = 完全答對的題數 ÷ 全部題數。',
  pointCount: '題完全答對，全部',
  pointUnit: '題',
  pointSource: '整題判定直接取匯出的評分結果，不另外請模型評分。',
  source: '資料來源',
  filters: '篩選條件',
  matching: (count: number) => `符合的題目有 ${count} 題`,
  clear: '清除篩選',
  current: '目前的題目',
  empty: '沒有符合篩選條件的題目。',
  subset: '指定的子集',
  everySeed: '三個版本都退化',
  notFound: (item: string) => `找不到題目 ${item}：它不在這組比較所選的 seed 裡。請從選單另選一題。`
};

/** The error tags as the cases name them (spec 4.7). */
export const ERROR_TAG_LABELS: Record<ErrorTag, string> = {
  format: '格式',
  clarify_timing: '反問時機',
  action: '動作',
  company: '公司',
  other_params: '其他參數',
  missed: '漏選',
  extra: '多選'
};

/** Which side got an item wrong, as the filter names it. */
export const OUTCOME_LABELS: Record<Outcome, string> = {
  base_wrong: '比較前答錯',
  ft_wrong: '比較後答錯',
  changed: '改善或退化'
};

/** The item kinds as the cases name them. */
export const KIND_LABELS: Record<Kind, string> = {
  single: '單一動作',
  multi: '多意圖',
  clarify: '資訊不足',
  out_of_scope: '超出範圍'
};

/** The case filters' names in the filter note. */
export const FILTER_TEXT = {
  tag: (label: string) => `錯誤類型：${label}`,
  gold: (label: string) => `標準動作：${label}`,
  kind: (label: string) => `題型：${label}`,
  cell: (row: string, column: string) => `矩陣格：${row} → ${column}`
};

/** The case list's words (spec 4.7). */
export const LIST_TEXT = {
  title: '微調後，哪些題答對、哪些答錯？',
  question: '同一份考卷逐題比較：哪些題目改善、哪些退化。',
  howToRead: '先選比較組與篩選條件，再點一列看這題的詳情。',
  comparisonLabel: '比較組',
  comparison: (baseline: string, candidate: string, split: string) => `${baseline} → ${candidate} · ${split}`,
  split: '資料集',
  seed: '微調版本',
  once: '只推論一次',
  tag: '錯誤類型',
  gold: '標準動作',
  kind: '題型',
  outcome: '哪一邊答錯',
  any: '全部',
  all: '全部',
  statuses: '狀態',
  items: '題',
  pick: '點清單裡的題目，這裡會並排列出兩邊的判斷。',
  open: '開完整評分頁',
  detail: '查看詳情',
  question_column: '題目',
  gold_column: '預期動作',
  result_column: '結果',
  action_column: '操作',
  baseline: '原始模型',
  candidate: '微調後',
  previous: '上一題',
  next: '下一題',
  close: '關閉',
  tags: '錯誤類型',
  versions: '各版本的結果',
  technical: '原始輸出與逐欄檢查',
  live: (item: string) => `顯示 ${item} 的兩邊判斷`,
  subsetTitle: (total: string) => `這組子集共 ${total} 題`,
  asked: '反問',
  exact: '完全命中',
  of: '／'
};

/** Whether each side got the item exactly right, read from the pair's status: baseline, then candidate. */
export const STATUS_OUTCOMES: Record<Status, readonly [boolean, boolean]> = {
  improved: [false, true],
  regressed: [true, false],
  both_right: [true, true],
  both_wrong: [false, false]
};

/** A side's mark in the test library's table. */
export const OUTCOME_MARKS = {
  true: { icon: 'i-lucide-circle-check', color: 'text-success', label: '答對' },
  false: { icon: 'i-lucide-circle-x', color: 'text-error', label: '答錯' }
} as const;

/** A subset's table: the seed, then one column per side. */
export const SUBSET_GRID = 'grid grid-cols-[auto_1fr_1fr] gap-x-4 gap-y-1 text-sm';

/** The arguments a call is written with, as the "why" sentence names them, in the order a call is written. */
export const ARGUMENT_NAMES = [
  { field: 'company', name: '公司' },
  { field: 'field', name: '查詢欄位' },
  { field: 'doc_type', name: '文件類型' },
  { field: 'missing', name: '要追問的資訊' }
] as const;

/** The "why" sentence: the pairing rule picks the clause, each differing field adds a fragment (spec 4.7). */
export const WHY_TEXT = {
  failed: (sentence: string) => `輸出不合格式：${sentence}，視為沒有呼叫任何工具`,
  format: '輸出不合格式',
  missed: (gold: string) => `少做一步：還應該${gold}`,
  extra: (prediction: string) => `多做一步：不該${prediction}`,
  action: (gold: string, prediction: string) => `動作不對：應該${gold}，模型卻${prediction}`,
  argument: (fragments: string) => `參數不對：${fragments}`,
  field: (name: string, gold: string, prediction: string) => `${name}應該是「${gold}」，模型填了「${prediction}」`,
  empty: '（沒填）',
  match: '全部符合標準答案'
};

export const ANSWER_TEXT = {
  version: (name: string) => `版本${name}`,
  did: '做了什麼',
  why: '為什麼',
  loading: '讀取這題的輸出…',
  differ: (name: string) => `${name}的三個版本這題答案不同`,
  paired: '訓練時教過的例子',
  pairedGold: '標準答案',
  toExample: '在訓練題庫看這一題',
  details: '技術明細',
  detailsNote: '判定程序、原始輸出、比較組、run ID 與訓練 seed。',
  comparison: '比較組',
  run: 'run',
  notInFilter: '不在目前篩選內',
  live: (item: string, version: string) => `顯示 ${item}${version ? `，${version}` : ''}`
};

/**
 * What a version switch changes (spec 4.7): on most comparisons only the fine-tuned column, whose
 * buttons sit under it with its score; where the left column also has one run per version, both
 * columns, so the buttons sit above them, name the version in each and carry no single score.
 */
export const VERSION_MODES = {
  candidate: {
    title: '換一個微調版本',
    note: '三個版本從同一個原始模型各自獨立微調，沒有先後或優劣。',
    columns: [false, true],
    above: false,
    label: (name: string, score: string) => `${name} · ${score}`
  },
  both: {
    title: '換一個版本（兩欄一起換）',
    note: '這組比較兩邊都有三個版本的結果，換版本時兩欄一起換成同一個版本。三個版本各自獨立訓練，沒有先後或優劣。',
    columns: [true, true],
    above: true,
    label: (name: string) => name
  }
} as const;
export type VersionMode = (typeof VERSION_MODES)[keyof typeof VERSION_MODES];

/** The check table's rows, in the order the scorer runs them (spec 4.7). */
export const CHECK_ORDER = ['syntax', 'schema', 'action', 'arguments', 'exact'] as const;
export type Check = (typeof CHECK_ORDER)[number];

export const CHECK_LABELS: Record<Check, string> = {
  syntax: 'JSON 語法',
  schema: 'Schema 驗證',
  action: '決策動作',
  arguments: '正規化後的參數',
  exact: '整題完全命中'
};

/** A passed or failed check: an icon and a word, not only a colour (spec section 7). */
export const CHECK_MARKS = {
  true: { icon: 'i-lucide-circle-check', class: 'mt-0.5 size-4 shrink-0 text-success' },
  false: { icon: 'i-lucide-circle-x', class: 'mt-0.5 size-4 shrink-0 text-error' }
} as const;

/** Regressed items first (spec 4.7), then improved, both wrong and both right. */
export const CASE_STATUS_ORDER: Status[] = ['regressed', 'improved', 'both_wrong', 'both_right'];

/** The shown seed's row in the seed table. */
export const CURRENT_ROW_CLASS = 'bg-elevated';

/** A column the test library's table drops on a phone; the row itself still opens the item. */
export const NARROW_HIDDEN = 'max-sm:hidden';

/** A side's mark column: narrow and centred. */
export const MARK_COLUMN = 'w-20 text-center';

/** Every row of the test library's table opens its item, so it reads as clickable. */
export const CLICKABLE_ROW = 'cursor-pointer hover:bg-elevated/60';

/** The question bar held under the top bar while the scoring scrolls. */
export const PINNED_BAR = 'sticky top-(--ui-header-height) z-10 shadow-md';

/** The drawer is wide enough for both sides' answers next to each other from a laptop. */
export const DRAWER_UI = { content: 'sm:max-w-3xl' };

/** The rewrite examples under the answers (spec 4.7): demonstration wordings, each measured on both models. */
export const REWRITE_TEXT = {
  title: '怎麼問會更好？',
  badge: '示範題',
  note: '看過原題結果後寫的示範題，不計入任何指標。',
  tag: (label: string) => `這題錯在：${label}`,
  key: '改善關鍵',
  prompt: '示範問題',
  expected: '預期行為',
  measured: '實測結果',
  same: '與原題相同',
  reproduced: '重跑結果與原本的評測輸出完全相同',
  notReproduced: '重跑結果與原本的評測輸出不同',
  failed: '輸出不合格式，視為沒有呼叫任何工具',
  none: '沒有呼叫任何工具',
  tryIt: '帶入即時判斷',
  setting: '實測環境',
  settingLine: (environment: string, image: string) => `${environment}，映像 ${image}`,
  modelLine: (name: string, gguf: string) => `${name}：${gguf}`,
  slice: '同型態的題目',
  sliceLine: (shape: string, train: string, model: string, exact: string, total: string) =>
    `${shape}：訓練集有 ${train} 題；${model}在測試集同型態答對 ${exact}／${total} 題`,
  sliceSource: (model: string, environment: string) =>
    `測試集數字來自${model}的原題評測（${environment}），示範題的實測環境見上方。`,
  noSlice: '同型態題數：不知道（這題不屬於任何事先列出的型態）',
  limits: '限制',
  sources: '方法出處'
};

/** The wordings from least to most specific, each with its badge colour. */
export const REWRITE_LEVELS: Record<RewriteLevel, { label: string; color: 'error' | 'warning' | 'success' }> = {
  vague: { label: '資訊不足', color: 'error' },
  partial: { label: '部分明確', color: 'warning' },
  clear: { label: '完全明確', color: 'success' }
};

/** Each slice of items shaped alike, named by the shape of its question and standard answer. */
export const SLICE_LABELS: Record<SliceId, string> = {
  company_referent: '用「那家」「它」等代稱指公司、要反問公司',
  company_bare: '沒提公司、要反問公司',
  metric_cue: '問「表現如何」這類籠統說法、要反問指標',
  metric_bare: '沒說要看什麼、要反問指標',
  two_missing: '同時缺兩項資訊、要一次反問',
  multi_oos_first: '多個意圖，第一個超出業務範圍',
  multi_oos_later: '多個意圖，後面有超出業務範圍的',
  multi_clarify: '多個意圖，其中一個要反問',
  multi_tools: '多個意圖，要呼叫多個工具'
};

export const REWRITE_LIMITS = [
  '型態是看過結果後才分的，不是事先登記的假設。',
  '每題只有三種問法，同型態的題數也少，不能當成統計結論。',
  '問法清楚時答對，只說明兩者相關，不代表就是原因。',
  '沒有拿這些問法重新訓練來驗證改善。'
];

export const REWRITE_SOURCES = [
  {
    label: 'Gardner et al. 2020, Evaluating Models’ Local Decision Boundaries via Contrast Sets',
    href: 'https://arxiv.org/abs/2004.02709'
  },
  {
    label: 'Ribeiro et al. 2020, Beyond Accuracy: Behavioral Testing of NLP Models with CheckList',
    href: 'https://arxiv.org/abs/2005.04118'
  }
];

/** Focusable from a script but not a stop on the Tab key: a row takes the focus back when the drawer closes. */
export const FOCUS_ONLY = -1;

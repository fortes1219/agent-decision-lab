import type { Status } from '@/service/schema/common';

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
  subset: (id: string) => `子集 ${id}`,
  everySeed: '每個 seed 都退化',
  notFound: (item: string) => `找不到題目 ${item}：它不在這組比較所選的 seed 裡。請從選單另選一題。`
};

/** The 2×2 grid's rows in plain words: the base model's row first, then the fine-tuned row (spec section 2.7). */
export const SIDE_NAMES = ['原始模型', '微調後'];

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

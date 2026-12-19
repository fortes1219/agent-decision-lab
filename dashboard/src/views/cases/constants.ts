import type { Status } from '@/service/schema/common';

export const SCORING_TEXT = {
  title: '這題怎麼評分',
  back: '回到實驗總覽',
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
  empty: '沒有符合篩選條件的題目。',
  subset: (id: string) => `子集 ${id}`,
  everySeed: '每個 seed 都退化',
  notFound: (item: string) => `找不到題目 ${item}：它不在這組比較所選的 seed 裡。請從選單另選一題。`
};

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

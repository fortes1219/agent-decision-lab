import type { HumanReview } from '@/service/schema/runs';

/** The settings and reproduction words (spec 4.9). */
export const CONFIG_TEXT = {
  question: '這些結果用什麼資料、什麼設定跑出來？怎麼重現？',
  data: '資料來源',
  count: '筆',
  groups: '群組',
  generation: '產生方式',
  labeling: '標註規則',
  sources: '來源模型',
  review: '人工複核',
  duplicates: '跨 split 逐字重複',
  templates: '模板重疊',
  semantic: '語意近似',
  notChecked: '未檢查',
  runs: '執行設定',
  runsNote: '選一個 run 看它的設定；再選第二個，只列出兩邊不同的欄位。',
  first: '第一個 run',
  second: '第二個 run（比較用）',
  pick: '選一個 run',
  none: '不比較',
  field: '欄位',
  same: '兩個 run 的設定完全相同。',
  notRecorded: '沒有紀錄的欄位',
  reproduce: '重現方式',
  copy: '複製指令',
  copied: '已複製'
};

/** The "compare with none" choice in the second menu. */
export const NO_RUN = 'none';

/** A settings table: the field, then one column per run chosen. */
export const FIELD_GRIDS = {
  one: 'grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-4 gap-y-1 text-sm',
  two: 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm'
};

/** The data sources: one card per split, three across on a wide screen. */
export const DATA_LAYOUT = 'grid gap-3 md:grid-cols-2 lg:grid-cols-3';

/** How long "copied" stays on the button, in milliseconds. */
export const COPIED_MS = 2000;

/** Who checked a split's items and labels by hand. */
export const REVIEW_LABELS: Record<HumanReview, string> = {
  not_reviewed: '尚未人工複核',
  author_reviewed: '作者逐題複核'
};

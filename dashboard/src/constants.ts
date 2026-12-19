import type { z } from 'zod';
import type { AppErrorSource } from '@/service/error';
import type { Action, Direction, Metric, Split, Verdict } from '@/service/schema/common';
import { SectionSchema, type Section } from '@/service/schema/findings';

/**
 * The sections built so far, in page order. The side menu, the page and every link to a section
 * list only these, so no link leads to a heading with nothing under it (spec section 3).
 */
export const ShownSectionSchema = SectionSchema.extract(['overview', 'grid', 'ablation']);
export type ShownSection = z.infer<typeof ShownSectionSchema>;

/** The side menu, in the order the spec lists the sections (spec section 3). */
export const SECTION_LABELS: Record<Section, string> = {
  overview: '研究摘要',
  grid: '2×2 對照',
  confusion: '混淆矩陣',
  training: '訓練曲線',
  ablation: '實驗對照',
  resources: '資源用量',
  cases: '逐題案例',
  playground: '即時判斷與執行紀錄',
  config: '設定與重現'
};

/** How many characters of a commit or a SHA-256 the top bar shows; the full value is in its tooltip. */
export const SHORT_HASH_LENGTH = 7;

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

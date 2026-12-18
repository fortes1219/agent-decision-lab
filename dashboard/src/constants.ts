import type { Section } from '@/service/schema/findings';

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

/** The most times a failed read is retried. */
export const MAX_QUERY_RETRY = 2;

/** HTTP statuses from this one up are the server's fault and worth a retry. */
export const FIRST_SERVER_ERROR_STATUS = 500;

import type { AppErrorSource } from '@/service/error';

/** What the page says when a data file cannot be shown; never the error's own message or content. */
export const LOAD_ERROR_LABELS: Record<AppErrorSource, string> = {
  contract: '資料檔與頁面的格式不符，已停止顯示。',
  http: '讀不到資料檔。',
  network: '網路連線失敗，讀不到資料檔。',
  input: '要讀的資料不在清單裡。',
  unknown: '讀取資料時發生錯誤。'
};

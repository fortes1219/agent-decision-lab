import type { EventType } from '@/service/schema/common';

/** The live comparison's states this version has (spec 4.8): no invitation, or the service offline. */
export const LIVE_STATES = {
  noInvite: {
    title: '即時推論需要邀請連結',
    note: '公開報告與下方的執行紀錄可以照常查看。',
    icon: 'i-lucide-lock'
  },
  offline: {
    title: '推論服務離線',
    note: '即時推論暫停；公開報告與下方的執行紀錄可以照常查看。',
    icon: 'i-lucide-cloud-off'
  }
} as const;

export const PLAYGROUND_TEXT = {
  live: '即時判斷',
  trace: 'Agent 執行紀錄',
  traceNote:
    '事先錄好的 LangGraph agent 執行過程，不需要邀請，也不會呼叫模型。片段是為了展示流程挑選的，不代表成功率。',
  noTraces: '還沒有錄製的執行紀錄。',
  stub: '測試替身',
  stubNote: '工具回傳假資料，不查真實股價。',
  errors: '安排的錯誤',
  delays: '模擬延遲',
  delaysNote: '模擬延遲是為了呈現平行執行，不是效能數據。',
  seconds: (value: string) => `${value} 秒`,
  model: '決策模型',
  tried: (tried: string) => `試了 ${tried} 個問題才錄到這個行為`,
  question: '問題',
  supplements: '補充',
  prev: '上一步',
  next: '下一步',
  play: '播放',
  pause: '暫停',
  step: (current: string, total: string) => `第 ${current} 步，共 ${total} 步`,
  event: '這一步的內容',
  attempt: (attempt: string) => `第 ${attempt} 次嘗試`,
  span: (start: string, end: string) => `${start}–${end} ms`
};

export const EVENT_LABELS: Record<EventType, string> = {
  node: '節點',
  decision: '決策',
  tool_attempt: '工具呼叫',
  skip: '略過',
  pause: '暫停',
  resume: '恢復',
  end: '結束'
};

/** How long each step shows while playing, in milliseconds. */
export const PLAY_STEP_MS = 800;

/** How an event's content is indented. */
export const JSON_INDENT = 2;

/** One percent of the timeline's width. */
export const PERCENT = 100;

/** The timeline beside the step's content from a wide screen. */
export const PLAYER_LAYOUT = 'grid gap-4 lg:grid-cols-[3fr_2fr] [&>*]:min-w-0';

/** A timeline row: the step's name, then its bar. */
export const TIMELINE_ROW = 'grid grid-cols-[9rem_1fr] items-center gap-2 text-xs';

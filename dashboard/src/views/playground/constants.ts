import type { EventType } from '@/service/schema/common';

import type { z } from 'zod';
import type { ModelId, RefusedStateSchema } from '@/service/schema/live';

/** Why the live comparison cannot be used right now; `ready` is the only other state. */
export type Unavailable = 'checking' | 'offline' | z.infer<typeof RefusedStateSchema>;
export type Availability = Unavailable | 'ready';

/** What the live comparison says in each state it cannot be used (spec 4.8); the rest of the page still works. */
export const LIVE_STATES: Record<Unavailable, { title: string; note: string; icon: string }> = {
  checking: { title: '正在確認邀請', note: '公開報告與下方的執行紀錄可以照常查看。', icon: 'i-lucide-loader' },
  none: {
    title: '即時推論需要邀請連結',
    note: '公開報告與下方的執行紀錄可以照常查看。',
    icon: 'i-lucide-lock'
  },
  offline: {
    title: '推論服務離線',
    note: '即時推論暫停；公開報告與下方的執行紀錄可以照常查看。',
    icon: 'i-lucide-cloud-off'
  },
  invalid: {
    title: '邀請連結無效',
    note: '請確認連結完整；仍無法使用時，請向寄送邀請的人重新索取。',
    icon: 'i-lucide-link-2-off'
  },
  revoked: { title: '邀請已撤銷', note: '請向寄送邀請的人重新索取邀請連結。', icon: 'i-lucide-link-2-off' },
  expired: {
    title: '邀請已過期',
    note: '邀請連結發出後 30 天內有效；請向寄送邀請的人重新索取。',
    icon: 'i-lucide-calendar-x'
  },
  sessions_full: {
    title: '這組邀請同時使用的人數已滿',
    note: '一組邀請最多 5 人同時使用，請稍後再開啟邀請連結。',
    icon: 'i-lucide-users'
  }
};

/** Why a round was turned away before it was counted, by the gateway's status; the question stays. */
export const ROUND_NOTICES: Record<number, { text: string; session?: true }> = {
  401: { text: '授權已失效，請重新開啟邀請連結。', session: true },
  403: { text: '邀請已過期或撤銷，請向寄送邀請的人重新索取。', session: true },
  413: { text: '問題太長，請縮短後再送出。' },
  429: { text: '今天的次數已用完，台北時間午夜重置。' },
  503: { text: '目前排隊的人太多，請稍後再送一次。' }
};
export const ROUND_FAILED = '這一輪沒有送出，請再試一次。';

/** Why one side stopped; the other side keeps its result. */
export const FAILURE_LABELS = {
  timeout: '逾時',
  offline: '推論服務沒有回應',
  upstream: '推論服務回傳錯誤',
  cancelled: '已取消'
} as const;

/** The left side first. */
export const SIDE_ORDER: ModelId[] = ['base', 'ft'];

/** How a supplement joins a conversation, as the agent writes it (src/agent/state.py). */
export const SUPPLEMENT_JOINER = '\n補充：';

/** One example per kind the spec names: one query, several, missing information, out of scope. */
export const EXAMPLES = [
  { label: '單一查詢', text: '台積電現在股價多少' },
  { label: '多意圖', text: '查鴻海今天的成交量，再找聯發科最新的財報' },
  { label: '資訊不足', text: '它最近表現怎麼樣' },
  { label: '業務範圍外', text: '台積電現在該不該買' }
];

export const MISSING_LABELS = { company: '公司', time_range: '時間範圍', metric: '要看的數據' } as const;

export const LIVE_TEXT = {
  scope: '左右兩側用同一句問題各自判斷要呼叫哪些工具。只展示工具選擇，不查詢真實股價；結果不寫回評測集。',
  placeholder: '輸入一句金融查詢，例如「台積電現在股價多少」',
  examples: '範例',
  send: '送出',
  cancel: '取消',
  retry: '重試',
  remaining: (left: string) => `今天還能送 ${left} 次`,
  unlimited: '不限次數',
  modelOnly: '僅模型判斷',
  setting: 'CPU · JSON Schema 限制格式',
  waiting: '等待送出',
  queued: '排隊中',
  running: (queued: string) => `推論中（排隊 ${queued}）`,
  formatError: '格式錯誤',
  truncated: (tokens: string) => `輸出寫到 ${tokens} token 上限被截斷，JSON 沒寫完`,
  raw: '原始輸出',
  inputTokens: '輸入 token',
  queuedTime: '排隊時間',
  inferTime: '推論耗時',
  conversation: '這一側收到的對話',
  missing: '缺少的資訊',
  supplement: '補充',
  supplementPlaceholder: '補上缺少的資訊',
  supplementSend: '送出補充',
  shared: '兩側都需要補充，這一份補充會同時送給兩側。',
  oneSide: (side: string) => `只有${side}需要補充。`,
  differ: '對話內容已不同，不比較兩側。',
  same: '兩側判斷相同。',
  different: '兩側判斷不同。',
  ms: (value: string) => `${value} ms`
};

/** The two sides beside each other from a wide screen. */
export const SIDES_LAYOUT = 'grid gap-4 md:grid-cols-2 [&>*]:min-w-0';

export const PLAYGROUND_TEXT = {
  from: (item: string) => `問題從 ${item} 的示範題帶入`,
  back: '回到原題',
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

/** The question box opens two lines tall. */
export const QUESTION_ROWS = 2;

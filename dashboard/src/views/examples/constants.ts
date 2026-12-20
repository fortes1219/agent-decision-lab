import type { Action } from '@/service/schema/common';

/** Training items on one page of the list (spec 4.10, item 2). */
export const PAGE_SIZE = 10;

/** The page the list opens on when the address names none. */
export const FIRST_PAGE = 1;

/** The four decisions as the training examples name what the model was taught. */
export const TEACHING_LABELS: Record<Action, string> = {
  market_data: '查行情',
  retrieve: '找文件',
  clarify: '先追問',
  out_of_scope: '超出範圍'
};

export const EXAMPLES_TEXT = {
  title: '模型學過哪些題？',
  intro: '這些題目只用來教模型，不列入最後的測試。',
  totalsCount: '共 ',
  totalsActions: ' 道訓練題、',
  totalsMulti: ' 個標準動作，其中 ',
  totalsEnd: ' 題含多個動作。',
  decision: '教給模型的判斷',
  example: '一道訓練題',
  gold: '標準動作',
  actions: '此類動作數',
  all: '全部',
  search: '搜尋訓練題原文',
  matching: (count: number) => `符合 ${count} 題`,
  empty: '沒有符合的訓練題',
  notFound: (id: string) => `目前的分類與搜尋裡沒有訓練題 ${id}。`,
  file: '訓練題庫（training-examples.json）',
  detail: '查看詳情',
  prompt: '訓練原文',
  annotation: '教給模型的 JSON 標註',
  calls: '每個工具呼叫的參數',
  call: (index: number, sentence: string) => `第 ${index} 個呼叫：${sentence}`,
  noArguments: '這個動作不帶參數。',
  argument: '參數',
  field: 'JSON 欄位',
  value: '值',
  previous: '上一題',
  next: '下一題',
  live: (id: string) => `顯示訓練題 ${id}`
};

/**
 * The keys of each call as the training completions write them: the decision schema's fields in its
 * order (src/schemas.py). Keys an action does not take are left out; a retrieve's company stays even
 * when it is null.
 */
export const TAUGHT_KEYS = {
  market_data: ['action', 'company', 'field'],
  retrieve: ['action', 'doc_type', 'company'],
  clarify: ['action', 'missing'],
  out_of_scope: ['action']
} as const;

/** The annotation is shown indented, two spaces a level. */
export const JSON_INDENT = 2;

/** A row of the list opens its item; the pointer says so. */
export const CLICKABLE_ROW = 'cursor-pointer hover:bg-elevated/60';

/** The drawer is wide enough for the annotation and the argument tables from a laptop. */
export const DRAWER_UI = { content: 'sm:max-w-2xl' };

/** The test item the reader came from (spec 4.10, item 4). */
export const AGAINST_TEXT = {
  label: '正在對照的測試題',
  gold: '標準答案',
  back: '回到這一題'
};

/** The row the address names: marked so the eye finds it. */
export const MARKED_ROW = 'bg-primary/10 ring-1 ring-primary';

/** The marked row is a stop on the Tab key, so the reader can go on from it. */
export const MARKED_TAB_STOP = 0;

/** A table column left out on a phone; its content is shown in another column there. */
export const NARROW_HIDDEN = 'max-sm:hidden';

/** A column of counts, right-aligned so the digits line up. */
export const NUMBER_COLUMN = 'text-right tabular-nums';

/** A row of the list. */
export const ROW_FRAME = 'grid gap-1 px-3 py-3 sm:grid-cols-[6rem_1fr_auto] sm:items-center sm:gap-4';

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
  file: '訓練題庫（training-examples.json）'
};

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
export const ROW_FRAME = 'grid gap-1 px-3 py-3 sm:grid-cols-[6rem_1fr] sm:gap-4';

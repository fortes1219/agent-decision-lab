import type { SelectionKey } from '@/service/schema/selection';

/** The address's selection keys as the page names them. */
export const SELECTION_KEY_LABELS: Record<SelectionKey, string> = {
  cmp: '比較組',
  metric: '指標',
  split: '資料集',
  seed: 'seed',
  status: '狀態',
  subset: '子集',
  item: '題目'
};

/** The content's width on a desktop, about 1240 px (spec section 7). */
export const CONTENT_WIDTH = 'max-w-310';

/** Why a selection in the address cannot be shown, and the way out. */
export const PROBLEM_TEXT = {
  title: '網址的選取條件無法顯示',
  reset: '重設這些條件',
  invalid: (label: string) => `「${label}」不是有效的值。`,
  unknownComparison: (id: string) => `找不到比較組 ${id}。`,
  splitMismatch: (id: string, expected: string, given: string) =>
    `比較組 ${id} 用的是${expected}，網址指定的是${given}。`
};

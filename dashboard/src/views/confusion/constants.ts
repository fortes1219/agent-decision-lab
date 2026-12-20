/** The decision matrices' words (spec 4.3). */
export const CONFUSION_TEXT = {
  question: '模型最常把哪種動作做錯？',
  howToRead:
    '每一列是標準答案該做的動作，每一欄是模型實際做的動作，格子裡是決策次數；一題可以有好幾個決策。有底色的對角線是動作選對，其餘都是選錯。點一格，下方的逐題案例會列出涉及的題目。',
  left: '左邊',
  right: '右邊',
  corner: '標準答案＼模型',
  mismatches: '動作選對但參數不符',
  times: '次',
  picked: (row: string, column: string) => `已選：${row} → ${column}`,
  pickedCount: (decisions: string, items: string) => `${decisions} 個決策，涉及 ${items} 題`,
  cellLabel: (row: string, column: string, decisions: string, items: string) =>
    `標準答案 ${row}、模型 ${column}：${decisions} 個決策，涉及 ${items} 題`,
  empty: '—',
  notes: [
    '多出：模型多做了標準答案沒有的動作。',
    '漏掉：標準答案有、模型沒做的動作。',
    '格式錯誤：輸出無法解析或不符合 Schema 時，標準答案的每個動作都算在這一欄。'
  ]
};

/** A matrix: a column for the gold action, then one per predicted column; all of it fits a phone's width. */
export const MATRIX_GRID =
  'grid grid-cols-[3.5rem_repeat(6,minmax(0,1fr))] gap-1 text-sm sm:grid-cols-[6rem_repeat(6,minmax(0,1fr))]';

/** Both matrices side by side from a wide screen; one above the other on a phone (spec 4.3). */
export const MATRICES_LAYOUT = 'grid gap-6 lg:grid-cols-2 [&>*]:min-w-0';

/** The two run menus. */
export const RUN_MENUS_LAYOUT = 'grid gap-3 sm:grid-cols-2';

/** A cell's look: the diagonal is a right action, the picked cell stands out. */
export const CELL_LOOKS = {
  picked: { variant: 'solid', color: 'primary' },
  diagonal: { variant: 'soft', color: 'primary' },
  other: { variant: 'ghost', color: 'neutral' }
} as const;

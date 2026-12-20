/** The resource numbers' words (spec 4.6). */
export const RESOURCES_TEXT = {
  question: '訓練與推論要多少資源？',
  training: '訓練（GPU）',
  vram: '程式記錄的 VRAM 峰值',
  vramNote: '訓練程式記錄的峰值，不是整張顯示卡的用量。',
  speed: '單題推論（CPU）',
  speedSetting: (cpu: string, threads: string, requests: string, llama: string) =>
    `${cpu} · ${threads} 執行緒 · 每個模型 ${requests} 題 · llama.cpp ${llama}`,
  firstIncluded: {
    included: '分位數包含首題。',
    excluded: '分位數不含首題。',
    unknown: '原始紀錄沒有說明分位數是否包含首題，口徑未知。'
  },
  first: '首題耗時',
  median: '延遲中位數',
  p95: '延遲 p95',
  tokens: '生成速度',
  tokensUnit: 'tok/s',
  memory: '記憶體峰值',
  batch: '整批推論（CPU）',
  batchColumns: ['run', '模型檔', '檔案大小', '執行緒', '完全命中', '總耗時'],
  of: '／',
  notes: [
    '2 執行緒的單題數據與 4 執行緒的整批數據不能互相換算。',
    '整批推論用的是重訓版 seed 17，不能拿來和整體結果裡 E1 三個 seed 的平均直接比較。',
    'E1 在 GPU 上評測時每批刻意暫停 0.5 秒，不列為推論速度基準。'
  ]
};

/** The speed table: the measure, then one column per model. */
export const SPEED_GRID = 'grid grid-cols-[auto_repeat(2,minmax(0,1fr))] gap-x-4 gap-y-1 text-sm';

/** The batch table: one row per run; it scrolls on a phone. */
/** The batch table: on a phone the model file's column is left out, so the table fits without scrolling. */
export const BATCH_GRID =
  'grid grid-cols-[repeat(5,auto)] gap-x-3 gap-y-1 text-sm sm:grid-cols-[repeat(6,auto)] sm:gap-x-4';
export const FILE_COLUMN = 1;
export const ON_WIDE = 'hidden sm:inline';

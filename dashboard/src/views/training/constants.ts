/** The training curves' words (spec 4.4). */
export const TRAINING_TEXT = {
  question: '訓練過程穩定嗎？最後用的是哪一個 checkpoint？',
  howToRead:
    '實線是 training loss，虛線是 validation loss，圓點是各 seed 採用的 checkpoint（validation loss 最低的那一步）。橫軸是 optimizer step，顯示未平滑的原始資料。',
  caution: '尚未逐 checkpoint 評估決策品質，最低 validation loss 不代表決策最準。',
  seeds: '顯示的 seed',
  loss: 'Loss',
  gradNorm: 'Gradient norm',
  learningRate: 'Learning rate',
  step: 'optimizer step',
  run: 'run',
  seed: 'seed',
  bestStep: '採用的 step',
  bestLoss: '最低 validation loss',
  validation: '驗證集筆數',
  maxLength: '長度上限（token）',
  longest: '最長的一筆（token）',
  truncated: '被截斷的筆數',
  nan: 'NaN 的 step 數',
  peak: 'Gradient norm 峰值',
  atStep: (step: string) => `（step ${step}）`
};

/** How many decimals a loss and a gradient norm show. */
export const LOSS_DIGITS = 4;

/** One colour per seed, in the order the runs are listed. */
export const SEED_COLORS = ['var(--color-blue-500)', 'var(--color-orange-500)', 'var(--color-emerald-500)'];

/** The validation loss is the dashed line. */
export const DASH = '6 4';

export const MAIN_CHART_HEIGHT = 280;
export const SMALL_CHART_HEIGHT = 160;
export const DOT_RADIUS = 5;

/** The main chart, then the two small ones beside it from a wide screen. */
export const CHARTS_LAYOUT = 'grid gap-4 lg:grid-cols-[2fr_1fr] [&>*]:min-w-0';

/** The per-run table: the run, then one column per number. */
export const RUN_GRID = 'grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm';

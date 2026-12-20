import { formatNum } from '@/format';
import type { Training } from '@/service/api/data';
import { refOf } from '@/service/ref';
import { LOSS_DIGITS, SEED_COLORS, TRAINING_TEXT } from '../constants';

type Tab = Training['tabs'][number];
type TrainingRun = Tab['runs'][number];

/** A curve's points, each tagged with its run's seed so the chart colours it. */
const pointsOf = (run: TrainingRun, points: TrainingRun['loss']) =>
  points.map(point => ({ step: point.step, value: point.value, seed: String(run.seed) }));

const fixed = (value: number) => value.toFixed(LOSS_DIGITS);

/** One run's numbers below the charts, each counted number with its place in the file. */
function runRowOf(tab: Tab, run: TrainingRun) {
  const ref = (field: string) => refOf('training.json', ['tabs', 'id', tab.id], ['runs', 'run', run.run], field);
  const count = (field: string, value: TrainingRun['longest_example']) => ({
    label: field,
    text: formatNum(value, 'count'),
    ref: ref(field)
  });
  return {
    run: run.run,
    seed: run.seed,
    bestLoss: { text: String(run.best_eval_loss), ref: ref('best_eval_loss') },
    peak: `${fixed(run.grad_norm_peak.value)}${TRAINING_TEXT.atStep(formatNum(run.grad_norm_peak.step, 'count'))}`,
    counts: [
      { name: TRAINING_TEXT.bestStep, ...count('best_step', run.best_step) },
      { name: TRAINING_TEXT.validation, ...count('validation_examples', run.validation_examples) },
      { name: TRAINING_TEXT.maxLength, ...count('max_length_cap', run.max_length_cap) },
      { name: TRAINING_TEXT.longest, ...count('longest_example', run.longest_example) },
      { name: TRAINING_TEXT.truncated, ...count('truncated_examples', run.truncated_examples) },
      { name: TRAINING_TEXT.nan, ...count('nan_steps', run.nan_steps) }
    ]
  };
}

/** One tab's curves for the seeds shown (spec 4.4), and every run's numbers. */
export function curvesOf(tab: Tab, seeds: number[]) {
  const runs = tab.runs.filter(run => seeds.includes(run.seed));
  return {
    loss: runs.flatMap(run => pointsOf(run, run.loss)),
    evalLoss: runs.flatMap(run => pointsOf(run, run.eval_loss)),
    best: runs.map(run => ({ step: run.best_step, value: run.best_eval_loss, seed: String(run.seed) })),
    gradNorm: runs.flatMap(run => pointsOf(run, run.grad_norm)),
    learningRate: runs.flatMap(run => pointsOf(run, run.learning_rate)),
    colors: {
      domain: tab.runs.map(run => String(run.seed)),
      range: tab.runs.map((_, place) => SEED_COLORS[place % SEED_COLORS.length] ?? '')
    },
    rows: runs.map(run => runRowOf(tab, run))
  };
}
export type Curves = ReturnType<typeof curvesOf>;

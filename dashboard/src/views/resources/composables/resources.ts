import { formatNum, type NumberStyle } from '@/format';
import type { Resources } from '@/service/api/data';
import { refOf } from '@/service/ref';
import { RESOURCES_TEXT } from '../constants';

type SpeedModel = Resources['speed']['models'][number];

/** Each speed measure across the models, with the style it is written in; tokens per second as recorded. */
type SpeedField =
  'first_latency_s' | 'median_latency_s' | 'p95_latency_s' | 'output_tokens_per_s' | 'peak_memory_bytes';
const SPEED_ROWS: { label: string; field: SpeedField; style?: NumberStyle; unit: string }[] = [
  { label: RESOURCES_TEXT.first, field: 'first_latency_s', style: 'seconds', unit: '' },
  { label: RESOURCES_TEXT.median, field: 'median_latency_s', style: 'seconds', unit: '' },
  { label: RESOURCES_TEXT.p95, field: 'p95_latency_s', style: 'seconds', unit: '' },
  { label: RESOURCES_TEXT.tokens, field: 'output_tokens_per_s', unit: RESOURCES_TEXT.tokensUnit },
  { label: RESOURCES_TEXT.memory, field: 'peak_memory_bytes', style: 'mib', unit: '' }
];

/** One speed cell: the value in its style, or as recorded when it has none. */
function speedCell(model: SpeedModel, row: (typeof SPEED_ROWS)[number]) {
  const value = model[row.field];
  return {
    text: row.style ? formatNum(value, row.style) : String(value),
    format: row.style ?? 'text',
    ref: refOf('resources.json', 'speed', ['models', 'gguf', model.gguf], row.field),
    source: model.source
  };
}

/** The resource numbers (spec 4.6): training memory, single-request speed and whole-split batches. */
export function resourcesOf(data: Resources) {
  const models = data.speed.models;
  return {
    training: data.training.map(entry => ({
      run: entry.run,
      gpu: entry.gpu,
      text: formatNum(entry.peak_vram_bytes, 'mib'),
      ref: refOf('resources.json', ['training', 'run', entry.run], 'peak_vram_bytes'),
      source: entry.source
    })),
    setting: RESOURCES_TEXT.speedSetting(
      data.speed.cpu,
      formatNum(data.speed.threads, 'count'),
      formatNum(data.speed.requests, 'count'),
      data.speed.llama_cpp
    ),
    first: RESOURCES_TEXT.firstIncluded[data.speed.first_in_percentiles],
    models: models.map(model => model.gguf),
    speed: SPEED_ROWS.map(row => ({ ...row, cells: models.map(model => speedCell(model, row)) })),
    batch: data.batch.map(entry => {
      const ref = (field: string) => refOf('resources.json', ['batch', 'run', entry.run], field);
      return {
        run: entry.run,
        file: entry.gguf,
        threads: formatNum(entry.threads, 'count'),
        size: { text: formatNum(entry.gguf_bytes, 'mib'), ref: ref('gguf_bytes') },
        exact: { text: formatNum(entry.exact, 'count'), ref: ref('exact') },
        count: { text: formatNum(entry.count, 'count'), ref: ref('count') },
        seconds: { text: formatNum(entry.seconds, 'seconds'), ref: ref('seconds') },
        source: entry.source
      };
    })
  };
}

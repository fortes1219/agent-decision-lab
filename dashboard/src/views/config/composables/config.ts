import { SPLIT_LABELS } from '@/constants';
import { formatNum } from '@/format';
import type { Runs } from '@/service/api/data';
import { refOf } from '@/service/ref';
import { CONFIG_TEXT, REVIEW_LABELS } from '../constants';

type RunRecord = Runs['runs'][number];

/** Each split's source, size, generation and what was and was not checked (spec 4.9). */
export const dataOf = (runs: Runs) =>
  runs.datasets.map(entry => ({
    split: entry.split,
    label: SPLIT_LABELS[entry.split],
    count: {
      text: formatNum(entry.count, 'count'),
      ref: refOf('runs.json', ['datasets', 'split', entry.split], 'count')
    },
    lines: [
      [CONFIG_TEXT.groups, formatNum(entry.groups, 'count')],
      [CONFIG_TEXT.sources, entry.sources.join('、')],
      [CONFIG_TEXT.generation, entry.generation],
      [CONFIG_TEXT.labeling, entry.labeling],
      [CONFIG_TEXT.review, REVIEW_LABELS[entry.human_review]],
      [CONFIG_TEXT.duplicates, formatNum(entry.exact_duplicates_across_splits, 'count')],
      [CONFIG_TEXT.templates, CONFIG_TEXT.notChecked],
      [CONFIG_TEXT.semantic, CONFIG_TEXT.notChecked]
    ],
    sha256: entry.sha256
  }));

const textOf = (value: RunRecord['fields'][string] | undefined) => (value === undefined ? '' : String(value));

/**
 * The settings of one run, or of two side by side with only the fields that differ (spec 4.9).
 * A field one run lacks shows empty on that side.
 */
export function fieldsOf(first: RunRecord, second?: RunRecord) {
  const names = [...new Set([...Object.keys(first.fields), ...Object.keys(second?.fields ?? {})])];
  const rows = names.map(name => ({
    name,
    values: [first, ...(second ? [second] : [])].map(run => textOf(run.fields[name]))
  }));
  return {
    rows: second ? rows.filter(row => row.values[0] !== row.values[1]) : rows,
    notRecorded: [first, ...(second ? [second] : [])].map(run => ({ run: run.run, fields: run.not_recorded }))
  };
}

/** Each way to reproduce the results, with its commands as one block to copy. */
export const reproduceOf = (runs: Runs) => runs.reproduce.map(entry => ({ ...entry, text: entry.commands.join('\n') }));

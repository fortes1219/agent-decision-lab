import { sentencesOf } from '@/composables/decision';
import { ACTION_ARGUMENTS } from '@/constants';
import type { Guide, TrainingExample, TrainingExamples } from '@/service/api/data';
import { ActionSchema } from '@/service/schema/common';
import type { Selection } from '@/service/schema/selection';
import { refOf } from '@/service/ref';
import { ARGUMENT_NAMES } from '@/views/cases/constants';
import { FIRST_PAGE, JSON_INDENT, PAGE_SIZE, TAUGHT_KEYS, TEACHING_LABELS } from '../constants';

/**
 * How the training examples read training-examples.json and the address (spec 4.10): the filters,
 * the page, the row the address names, the table of one item per action and the totals.
 */

const FILE = 'training-examples.json';

/** The filters, all of which an item must pass: the action it holds, and the search text in its prompt. */
const FILTERS: ((item: TrainingExample, selection: Selection) => boolean)[] = [
  (item, { category }) => category === undefined || item.gold.some(call => call.action === category),
  (item, { q }) => item.prompt.toLowerCase().includes((q ?? '').trim().toLowerCase())
];

/** One training item as a row: every gold call in plain words, repeats kept. */
const rowOf = (item: TrainingExample) => ({
  itemId: item.item_id,
  prompt: item.prompt,
  calls: item.gold.map(call => sentencesOf([call]))
});
export type ExampleRow = ReturnType<typeof rowOf>;

/** Where the item the address names sits among the filtered items; -1 when it is not there or none is named. */
const indexOf = (items: TrainingExample[], example?: string) => items.findIndex(item => item.item_id === example);

/** The page the address names, within the pages there are; the named item's page when there is one. */
function pageOf(index: number, page: number | undefined, pageCount: number) {
  const named = Math.floor(index / PAGE_SIZE) + 1;
  return index < 0 ? Math.min(page ?? FIRST_PAGE, pageCount) : named;
}

/** One gold call's arguments as a table: each argument the action takes, its name and its value as written. */
const paramsOf = (call: TrainingExample['gold'][number]) => ({
  action: call.action,
  sentence: sentencesOf([call]),
  rows: ACTION_ARGUMENTS[call.action].map(field => ({
    name: ARGUMENT_NAMES.find(entry => entry.field === field)?.name ?? field,
    field,
    value: JSON.stringify(call[field])
  }))
});

/** A gold call as the training completion writes it: only its action's keys, in the schema's order. */
const taughtOf = (call: TrainingExample['gold'][number]) =>
  Object.fromEntries(TAUGHT_KEYS[call.action].map(key => [key, call[key]]));

/** The item the address names, opened in the drawer: its prompt, its annotation as taught, each call's arguments. */
const detailOf = (item: TrainingExample) => ({
  itemId: item.item_id,
  prompt: item.prompt,
  annotation: JSON.stringify({ tool_calls: item.gold.map(taughtOf) }, null, JSON_INDENT),
  calls: item.gold.map(paramsOf)
});
export type ExampleDetail = ReturnType<typeof detailOf>;

/** The named item in the drawer, with the items before and after it among the filtered ones. */
function drawerOf(filtered: TrainingExample[], index: number) {
  const named = filtered[index];
  return {
    detail: named && detailOf(named),
    neighbours: named ? { previous: filtered[index - 1]?.item_id, next: filtered[index + 1]?.item_id } : {}
  };
}

/** The filtered items, the page in view, and the row the address names, if it is among them. */
export function libraryOf(examples: TrainingExamples, selection: Selection) {
  const filtered = examples.items.filter(item => FILTERS.every(passes => passes(item, selection)));
  const index = indexOf(filtered, selection.example);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = pageOf(index, selection.page, pageCount);
  return {
    matching: filtered.length,
    page,
    rows: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(rowOf),
    marked: index < 0 ? undefined : selection.example,
    ...drawerOf(filtered, index),
    /** The item the address names when the filters leave it out or no such item exists. */
    notFound: index < 0 ? selection.example : undefined
  };
}

const countRef = (field: string, action?: string) => refOf(FILE, ...[field, action].flatMap(step => step ?? []));

/** One row per action, in the actions' order: the configured example and how many calls hold it. */
export function tableOf(examples: TrainingExamples, guide: Guide) {
  return ActionSchema.options.map(action => {
    const id = guide.examples.find(entry => entry.action === action)?.item_id;
    const item = examples.items.find(candidate => candidate.item_id === id);
    return {
      action,
      label: TEACHING_LABELS[action],
      example: item && rowOf(item),
      count: { value: examples.action_counts[action], ref: countRef('action_counts', action) }
    };
  });
}

/** The filter's choices: every item, then each action with how many items hold it. */
export const categoriesOf = (examples: TrainingExamples) => [
  { action: undefined, count: { value: examples.count, ref: countRef('count') } },
  ...ActionSchema.options.map(action => ({
    action,
    count: { value: examples.item_counts[action], ref: countRef('item_counts', action) }
  }))
];

/** The totals under the table: items, calls (the per-action counts added up) and items with several actions. */
export const totalsOf = (examples: TrainingExamples) => ({
  count: { value: examples.count, ref: countRef('count') },
  actions: {
    value: Object.values(examples.action_counts).reduce((sum, value) => sum + value, 0),
    ref: countRef('action_counts')
  },
  multi: { value: examples.multi_action, ref: countRef('multi_action') }
});

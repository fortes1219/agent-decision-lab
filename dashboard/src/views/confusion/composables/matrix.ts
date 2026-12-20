import { MATRIX_COLUMN_LABELS, MATRIX_ROW_LABELS, SPLIT_LABELS, SWITCHER_TEXT } from '@/constants';
import { cellNameOf } from '@/composables/decision';
import { formatNum } from '@/format';
import type { CaseIndex, Confusion, Experiments, ItemComparison } from '@/service/api/data';
import { refOf } from '@/service/ref';
import {
  MatrixColumnSchema,
  MatrixRowSchema,
  SplitSchema,
  type MatrixColumn,
  type MatrixRow,
  type Split
} from '@/service/schema/common';
import type { MatrixCellSelection, Selection } from '@/service/schema/selection';
import { CELL_LOOKS, CONFUSION_TEXT } from '../constants';

type Matrix = Confusion['matrices'][number];
type MatrixCell = Matrix['cells'][number];

/** The first cell whose counts list the run; a run shared by several experiments is named by the first. */
const placeOf = (experiments: Experiments, run: string) =>
  experiments.experiments.flatMap(experiment =>
    experiment.cells
      .filter(cell => cell.counts.some(count => count.run === run))
      .map(cell => cellNameOf(experiments, experiment.id, cell.id))
  )[0];

const seedText = (seed: number | null) => (seed === null ? undefined : SWITCHER_TEXT.seedOption(seed));

/**
 * A run as a matrix's heading names it (spec 4.3): its cell's plain name and seed, and the model with
 * its decoding setting; a run no cell lists is named by its id.
 */
function runNameOf(experiments: Experiments, matrix: Matrix) {
  const name = placeOf(experiments, matrix.run);
  return {
    title: name?.plain ?? matrix.run,
    seed: seedText(matrix.seed),
    condition: [name?.model, name?.setting, SPLIT_LABELS[matrix.split]].filter(Boolean).join(' · ')
  };
}
export type RunName = ReturnType<typeof runNameOf>;

/** The run menu: every matrix by test set, each named by its cell and seed. */
export const runOptionsOf = (confusion: Confusion, experiments: Experiments) =>
  SplitSchema.options
    .map(split => ({ split, matrices: confusion.matrices.filter(matrix => matrix.split === split) }))
    .filter(({ matrices }) => matrices.length)
    .map(({ split, matrices }) => [
      { type: 'label' as const, label: SPLIT_LABELS[split] },
      ...matrices.map(matrix => {
        const name = runNameOf(experiments, matrix);
        return { label: [name.title, name.seed].filter(Boolean).join(' · '), value: matrix.run };
      })
    ]);

/** The address's run when there is a matrix for it, else the export's default. */
export const matrixOf = (confusion: Confusion, wanted: string | undefined, fallback: string) =>
  confusion.matrices.find(matrix => matrix.run === wanted) ??
  confusion.matrices.find(matrix => matrix.run === fallback);

const isPicked = (matrix: Matrix, cell: MatrixCell, picked?: MatrixCellSelection) =>
  picked?.run === matrix.run && picked.row === cell.row && picked.column === cell.column;

/** A cell's look, the first that applies: picked, then the diagonal. */
const LOOKS = [
  ['picked', isPicked],
  ['diagonal', (_: Matrix, cell: MatrixCell) => cell.row === cell.column]
] as const;
const lookOf = (matrix: Matrix, cell: MatrixCell, picked?: MatrixCellSelection) =>
  LOOKS.find(([, applies]) => applies(matrix, cell, picked))?.[0] ?? 'other';

/** One cell: its decisions with their place in the file, how many items they come from, and its look. */
function cellView(matrix: Matrix, cell: MatrixCell, picked?: MatrixCellSelection) {
  const decisions = formatNum(cell.decisions, 'count');
  const items = formatNum(cell.items.length, 'count');
  return {
    row: cell.row,
    column: cell.column,
    text: decisions,
    ref: refOf('confusion.json', ['matrices', 'run', matrix.run], ['cells', 'key', cell.key], 'decisions'),
    empty: !cell.items.length,
    picked: isPicked(matrix, cell, picked),
    look: CELL_LOOKS[lookOf(matrix, cell, picked)],
    label: CONFUSION_TEXT.cellLabel(MATRIX_ROW_LABELS[cell.row], MATRIX_COLUMN_LABELS[cell.column], decisions, items),
    summary: CONFUSION_TEXT.pickedCount(decisions, items)
  };
}
export type CellView = ReturnType<typeof cellView>;

/** A row's cells in column order; a pair the matrix does not count, such as extra and missed, is left empty. */
const rowCells = (matrix: Matrix, row: MatrixRow, picked?: MatrixCellSelection) =>
  MatrixColumnSchema.options.map((column: MatrixColumn) => {
    const cell = matrix.cells.find(candidate => candidate.row === row && candidate.column === column);
    return { column, view: cell && cellView(matrix, cell, picked) };
  });

/** One run's matrix as the page draws it: rows of cells, the argument mismatches and the picked cell. */
export function matrixView(experiments: Experiments, matrix: Matrix, picked?: MatrixCellSelection) {
  const rows = MatrixRowSchema.options.map(row => ({
    row,
    label: MATRIX_ROW_LABELS[row],
    cells: rowCells(matrix, row, picked)
  }));
  const pickedCell = rows.flatMap(row => row.cells.flatMap(cell => cell.view ?? [])).find(cell => cell.picked);
  return {
    run: matrix.run,
    name: runNameOf(experiments, matrix),
    columns: MatrixColumnSchema.options.map(column => ({ column, label: MATRIX_COLUMN_LABELS[column] })),
    rows,
    mismatches: {
      text: formatNum(
        Object.values(matrix.argument_mismatches).reduce((total, count) => total + count, 0),
        'count'
      ),
      ref: refOf('confusion.json', ['matrices', 'run', matrix.run], 'argument_mismatches')
    },
    picked: pickedCell && {
      title: CONFUSION_TEXT.picked(MATRIX_ROW_LABELS[pickedCell.row], MATRIX_COLUMN_LABELS[pickedCell.column]),
      summary: pickedCell.summary
    }
  };
}
export type MatrixView = ReturnType<typeof matrixView>;

const samePair = (row: ItemComparison, left: string, right: string) =>
  [row.baseline_run, row.candidate_run].join() === [left, right].join() ||
  [row.candidate_run, row.baseline_run].join() === [left, right].join();

/** A comparison row as the address names it: the comparison, its test set and its seed. */
const placeOfRow = (row: ItemComparison, split: Split): Selection => ({
  cmp: row.comparison,
  split,
  seed: row.seed ?? undefined
});

/**
 * Where a picked cell's items are listed (spec 3, 點選混淆矩陣): the comparison of the two runs in
 * view when there is one, else the first comparison the picked run takes part in, at its seed. The
 * list's default status is dropped, so every item with a decision in the cell is listed.
 */
export function casesOf(index: CaseIndex, left: string, right: string, cell: MatrixCellSelection): Selection {
  const rows = index.items.flatMap(item => item.comparisons.map(row => ({ row, split: item.split })));
  const found =
    rows.find(({ row }) => samePair(row, left, right)) ??
    rows.find(({ row }) => [row.baseline_run, row.candidate_run].includes(cell.run));
  return { left, right, cell, status: 'all', ...(found && placeOfRow(found.row, found.split)) };
}

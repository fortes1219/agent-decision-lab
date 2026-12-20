<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { GRID_TEXT } from '../constants';
import type { FormatRow } from '../composables/useGrid';

/** Per run: outputs that were not JSON, JSON that did not match the schema, and cut-off outputs. */
defineProps<{ rows: FormatRow[] }>();

const COUNT_FIELDS = [
  'count',
  'json_syntax_ok',
  'schema_ok',
  'unparseable',
  'parseable_not_schema',
  'truncated'
] as const;
const columns: TableColumn<FormatRow>[] = [
  { id: 'run', header: GRID_TEXT.formatColumns.run },
  ...COUNT_FIELDS.map(field => ({ id: field, header: GRID_TEXT.formatColumns[field] }))
];

/** The table's slots give the row untyped; this reads it back. */
const rowOf = (row: { original: FormatRow }) => row.original;
</script>

<template>
  <UTable :data="rows" :columns="columns" class="text-xs" data-test="format-errors">
    <template #run-cell="{ row }">
      <span class="font-mono text-muted">{{ rowOf(row).cell }}</span>
      <span class="ml-2 font-mono">{{ rowOf(row).run }}</span>
    </template>
    <template v-for="field in COUNT_FIELDS" :key="field" #[`${field}-cell`]="{ row }">
      <SourceValue :text="formatNum(rowOf(row)[field], 'count')" :data-ref="rowOf(row).ref(field)" format="count" />
    </template>
  </UTable>
</template>

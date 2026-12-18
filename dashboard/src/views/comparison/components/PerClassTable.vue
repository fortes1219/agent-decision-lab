<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import SourceValue from '@/components/SourceValue.vue';
import { ACTION_LABELS } from '@/constants';
import { formatNum } from '@/format';
import { GRID_TEXT, PER_CLASS_RATES } from '../constants';
import type { PerClassRow } from '../composables/useGrid';

/** Each action's precision, recall, F1 and support, per cell and run. */
defineProps<{ rows: PerClassRow[] }>();

const columns: TableColumn<PerClassRow>[] = [
  { id: 'run', header: GRID_TEXT.perClassColumns.run },
  { id: 'action', header: GRID_TEXT.perClassColumns.action },
  ...PER_CLASS_RATES.map(field => ({ id: field, header: GRID_TEXT.perClassColumns[field] })),
  { id: 'support', header: GRID_TEXT.perClassColumns.support }
];

/** The table's slots give the row untyped; this reads it back. */
const rowOf = (row: { original: PerClassRow }) => row.original;
</script>

<template>
  <UTable :data="rows" :columns="columns" class="text-xs" data-test="per-class">
    <template #run-cell="{ row }">
      <span class="font-mono text-muted">{{ rowOf(row).cell }}</span>
      <span class="ml-2 font-mono">{{ rowOf(row).run }}</span>
    </template>
    <template #action-cell="{ row }">{{ ACTION_LABELS[rowOf(row).action] }}</template>
    <template v-for="field in PER_CLASS_RATES" :key="field" #[`${field}-cell`]="{ row }">
      <SourceValue :text="formatNum(rowOf(row)[field], 'percent')" :data-ref="rowOf(row).ref(field)" format="percent" />
    </template>
    <template #support-cell="{ row }">
      <SourceValue
        :text="formatNum(rowOf(row).support, 'count')"
        :data-ref="rowOf(row).ref('support')"
        format="count"
      />
    </template>
  </UTable>
</template>

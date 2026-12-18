<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import { computed } from 'vue';
import type { Metric } from '@/service/schema/common';
import type { GridView } from '../composables/useGrid';
import GridCellValue from './GridCellValue.vue';

type GridRow = GridView['rows'][number];

/** The 2×2 table: models down, output constraint across. */
const props = defineProps<{ columns: string[]; rows: GridRow[]; metric: Metric }>();

const tableColumns = computed<TableColumn<GridRow>[]>(() => [
  { id: 'label', header: '' },
  ...props.columns.map((header, index) => ({ id: `cell-${index}`, header }))
]);
const cellSlots = computed(() => props.columns.map((_, index) => index));

/** The table's slots give the row untyped; this reads it back. */
const rowOf = (row: { original: GridRow }) => row.original;
</script>

<template>
  <UTable :data="rows" :columns="tableColumns" data-test="grid-table">
    <template #label-cell="{ row }">
      <span class="font-medium">{{ rowOf(row).label }}</span>
    </template>
    <template v-for="index in cellSlots" :key="index" #[`cell-${index}-cell`]="{ row }">
      <GridCellValue v-if="rowOf(row).cells[index]" :cell="rowOf(row).cells[index]" :metric="metric" />
    </template>
  </UTable>
</template>

<script setup lang="ts">
import type { Metric } from '@/service/schema/common';
import { GRID_LAYOUT } from '../constants';
import type { GridView } from '../composables/useGrid';
import GridCellValue from './GridCellValue.vue';

/**
 * The 2×2: models down, output constraint across. On a narrow screen each row stacks and each cell
 * names its column, so nothing runs off the side.
 */
defineProps<{ columns: string[]; rows: GridView['rows']; metric: Metric }>();
</script>

<template>
  <div class="divide-y divide-default" data-test="grid-table">
    <div class="hidden pb-2 text-sm font-semibold md:grid" :class="GRID_LAYOUT">
      <span />
      <span v-for="column in columns" :key="column">{{ column }}</span>
    </div>
    <div v-for="row in rows" :key="row.label" class="py-3" :class="GRID_LAYOUT">
      <p class="font-semibold">{{ row.label }}</p>
      <div v-for="(cell, index) in row.cells" :key="cell.id" class="space-y-1">
        <p class="text-xs text-muted md:hidden">{{ columns[index] }}</p>
        <GridCellValue :cell="cell" :metric="metric" />
      </div>
    </div>
  </div>
</template>

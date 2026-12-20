<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import { CURRENT_ROW_CLASS, SCORING_TEXT } from '../constants';
import type { SeedRow } from '../composables/scoring';

/**
 * The item in every training seed of the comparison (spec 4.7): the same items each time, so these
 * are observations of one item, and the baseline's single run is shared by every row.
 */
defineProps<{ rows: SeedRow[]; baseline?: string }>();

const columns: TableColumn<SeedRow>[] = [
  { id: 'seed', header: SCORING_TEXT.seedColumn },
  { id: 'run', header: SCORING_TEXT.runColumn },
  { id: 'verdict', header: SCORING_TEXT.verdictColumn },
  { id: 'status', header: SCORING_TEXT.statusColumn }
];

/** The table's slots give the row untyped; this reads it back as a seed row. */
const rowOf = (row: { original: SeedRow }) => row.original;

const meta = { class: { tr: (row: { original: SeedRow }) => (row.original.current ? CURRENT_ROW_CLASS : '') } };
</script>

<template>
  <div class="space-y-2" data-test="seed-results">
    <p class="font-semibold">{{ SCORING_TEXT.seedsTitle }}</p>
    <UTable :data="rows" :columns="columns" :meta="meta" class="text-sm">
      <template #seed-cell="{ row }">
        <span
          class="tabular-nums"
          :data-test="`seed-row-${rowOf(row).seed}`"
          :data-current="String(rowOf(row).current)"
          >{{ rowOf(row).seed }}</span
        >
      </template>
      <template #run-cell="{ row }">
        <span class="font-mono text-xs">{{ rowOf(row).run }}</span>
      </template>
      <template #verdict-cell="{ row }">
        <UBadge
          v-if="rowOf(row).verdict"
          :color="rowOf(row).verdict?.color"
          variant="subtle"
          :icon="rowOf(row).verdict?.icon"
          :aria-label="rowOf(row).verdict?.label"
          >{{ rowOf(row).verdict?.score }}</UBadge
        >
      </template>
      <template #status-cell="{ row }">
        <UBadge :color="rowOf(row).status.color" variant="outline" :icon="rowOf(row).status.icon">{{
          rowOf(row).status.label
        }}</UBadge>
      </template>
    </UTable>
    <template v-if="rows.length > 1">
      <p class="text-sm text-muted">{{ SCORING_TEXT.seedsNote(rows.length) }}</p>
      <p v-if="baseline" class="text-sm text-muted">{{ SCORING_TEXT.baselineOnce(baseline) }}</p>
    </template>
  </div>
</template>

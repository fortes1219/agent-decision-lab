<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import { MetricSchema } from '@/service/schema/common';
import ConditionList from './components/ConditionList.vue';
import DiffPanel from './components/DiffPanel.vue';
import FormatErrorsTable from './components/FormatErrorsTable.vue';
import GridTable from './components/GridTable.vue';
import MetricDefinitions from './components/MetricDefinitions.vue';
import PerClassTable from './components/PerClassTable.vue';
import { useGrid } from './composables/useGrid';
import { GRID_TEXT } from './constants';

const {
  error,
  grid,
  directions,
  conditions,
  promptFile,
  formatRows,
  metricItems,
  directionLabel,
  setMetric,
  openable,
  open
} = useGrid();

/** The select gives back a string; only a metric name changes the selection. */
const onMetric = (value: unknown) => {
  const parsed = MetricSchema.safeParse(value);
  return parsed.success && setMetric(parsed.data);
};
</script>

<template>
  <div class="space-y-6">
    <p class="text-muted">{{ GRID_TEXT.question }}</p>
    <LoadError v-if="error" :error="error" />
    <template v-else-if="grid">
      <div class="flex flex-wrap items-center gap-3">
        <span class="text-sm">{{ GRID_TEXT.metric }}</span>
        <USelect
          :model-value="grid.metric"
          :items="metricItems"
          class="w-56"
          data-test="metric-select"
          @update:model-value="onMetric"
        />
        <UBadge variant="subtle" color="neutral" data-test="metric-direction">{{ directionLabel }}</UBadge>
      </div>
      <GridTable :columns="grid.columns" :rows="grid.rows" :metric="grid.metric" />
      <p class="text-xs text-muted">{{ GRID_TEXT.spread }}</p>
      <div v-if="grid.perClass.length" class="space-y-2">
        <p class="text-sm font-medium">{{ GRID_TEXT.perClass }}</p>
        <PerClassTable :rows="grid.perClass" />
      </div>
      <DiffPanel :rows="grid.diffs" :selected="grid.selected" :openable="openable" @open="open" />
      <ConditionList v-if="conditions" :conditions="conditions" :prompt-file="promptFile" />
      <div v-if="formatRows" class="space-y-2">
        <p class="text-sm font-medium">{{ GRID_TEXT.formatErrors }}</p>
        <p class="text-xs text-muted">{{ GRID_TEXT.formatNote }}</p>
        <FormatErrorsTable :rows="formatRows" />
      </div>
      <div v-if="directions" class="space-y-2">
        <p class="text-sm font-medium">{{ GRID_TEXT.definitions }}</p>
        <MetricDefinitions :directions="directions" />
      </div>
    </template>
  </div>
</template>

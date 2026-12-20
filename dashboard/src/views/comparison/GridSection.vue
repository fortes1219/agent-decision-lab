<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { MetricSchema } from '@/service/schema/common';
import ConditionList from './components/ConditionList.vue';
import DiffPanel from './components/DiffPanel.vue';
import FormatErrorsTable from './components/FormatErrorsTable.vue';
import GridTable from './components/GridTable.vue';
import MetricDefinitions from './components/MetricDefinitions.vue';
import PerClassTable from './components/PerClassTable.vue';
import ResultDetails from './components/ResultDetails.vue';
import ResultHeadline from './components/ResultHeadline.vue';
import VersionBars from './components/VersionBars.vue';
import { useGrid } from './composables/useGrid';
import { useResults } from './composables/useResults';
import { GRID_TEXT, RESULTS_TEXT } from './constants';

const {
  error,
  grid,
  directions,
  conditions,
  changed,
  method,
  promptFile,
  formatRows,
  metricItems,
  directionLabel,
  setMetric,
  openable,
  open
} = useGrid();
const { headline, versions, differing, openDiffering, links, openLibrary } = useResults();

/** The select gives back a string; only a metric name changes the selection. */
const onMetric = (value: unknown) => {
  const parsed = MetricSchema.safeParse(value);
  return parsed.success && setMetric(parsed.data);
};
</script>

<template>
  <div class="space-y-8">
    <LoadError v-if="error" :error="error" />
    <template v-else-if="grid && headline">
      <div class="space-y-4">
        <h3 class="text-2xl font-bold" data-test="results-title">
          {{ RESULTS_TEXT.titleBefore
          }}<SourceValue
            :text="formatNum(headline.count.value, 'count')"
            :data-ref="headline.count.ref"
            format="count"
          />
          {{ RESULTS_TEXT.title }}
        </h3>
        <ResultHeadline :headline="headline" :links="openable ? links : undefined" @open="openLibrary" />
      </div>
      <VersionBars
        v-if="versions.length"
        :versions="versions"
        :count="headline.count"
        :linkable="openable && Boolean(differing)"
        :links="openable ? links?.versions : undefined"
        @differing="openDiffering"
        @open="openLibrary"
      />
      <div class="space-y-4">
        <h3 class="text-xl font-bold">{{ RESULTS_TEXT.gridTitle }}</h3>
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
        <p class="text-xs text-muted">{{ RESULTS_TEXT.gridNote }} {{ GRID_TEXT.spread }}</p>
        <p v-if="changed.length" class="text-sm" data-test="conditions-summary">
          {{ RESULTS_TEXT.shared }}{{ changed.join('、') }}。
        </p>
        <p class="font-semibold" data-test="diff-title">{{ RESULTS_TEXT.diffTitle }}</p>
        <DiffPanel :rows="grid.diffs" :selected="grid.selected" :openable="openable" @open="open" />
      </div>
      <ResultDetails :method="method" :codes="grid.rows.flatMap(row => row.cells)">
        <ConditionList v-if="conditions" :conditions="conditions" :prompt-file="promptFile" />
        <div v-if="grid.perClass.length" class="space-y-2">
          <p class="font-medium">{{ GRID_TEXT.perClass }}</p>
          <PerClassTable :rows="grid.perClass" />
        </div>
        <div v-if="formatRows" class="space-y-2">
          <p class="font-medium">{{ GRID_TEXT.formatErrors }}</p>
          <p class="text-xs text-muted">{{ GRID_TEXT.formatNote }}</p>
          <FormatErrorsTable :rows="formatRows" />
        </div>
        <div v-if="directions" class="space-y-2">
          <p class="font-medium">{{ GRID_TEXT.definitions }}</p>
          <MetricDefinitions :directions="directions" />
        </div>
      </ResultDetails>
    </template>
  </div>
</template>

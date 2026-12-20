<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { METRIC_LABELS } from '@/constants';
import { formatNum } from '@/format';
import type { Metric } from '@/service/schema/common';
import { RESULTS_TEXT, SELECTED_CELL_CLASS } from '../constants';
import type { GridCell } from '../composables/useGrid';

/**
 * One cell of the grid (spec 4.2): the mean, the spread over the versions or a single run, each
 * version's value, and how many outputs kept the format yet were wrong. The comparison in view is coloured.
 */
defineProps<{ cell: GridCell; metric: Metric }>();
</script>

<template>
  <div
    class="space-y-1"
    :class="cell.selected && SELECTED_CELL_CLASS"
    :data-selected="cell.selected"
    :data-test="`grid-cell-${cell.id}`"
  >
    <div class="flex flex-wrap items-baseline gap-2">
      <span class="text-lg font-semibold">
        <SourceValue :text="formatNum(cell.mean, 'percent')" :data-ref="cell.meanRef" format="percent" />
      </span>
      <SourceValue v-if="cell.seeded" :text="formatNum(cell.std, 'spread')" :data-ref="cell.stdRef" format="spread" />
      <span v-else class="text-xs text-muted">{{ RESULTS_TEXT.once }}</span>
    </div>
    <div v-if="cell.seeded" class="flex flex-wrap gap-x-3 text-xs text-muted">
      <span v-for="run in cell.runs" :key="run.run">
        <span v-if="run.version" class="mr-1">{{ RESULTS_TEXT.version(run.version) }}</span>
        <SourceValue
          :text="formatNum(run.value, 'percent')"
          :data-ref="run.ref"
          format="percent"
          :source="run.source"
          :denominator="run.denominator"
          :unit="METRIC_LABELS[metric].unit"
        />
      </span>
    </div>
    <div class="text-xs" :data-test="`valid-wrong-${cell.id}`">
      {{ RESULTS_TEXT.validWrong }}
      <SourceValue :text="cell.validWrong.text" :data-ref="cell.validWrong.ref" format="range" />
      {{ RESULTS_TEXT.validWrongUnit }}
    </div>
    <div v-if="cell.companion" class="text-xs text-muted">
      {{ METRIC_LABELS[cell.companion.metric].name }}
      <SourceValue :text="formatNum(cell.companion.mean, 'percent')" :data-ref="cell.companion.ref" format="percent" />
    </div>
  </div>
</template>

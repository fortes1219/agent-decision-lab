<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { METRIC_LABELS } from '@/constants';
import { formatNum } from '@/format';
import type { Metric } from '@/service/schema/common';
import { GRID_TEXT } from '../constants';
import type { GridCell } from '../composables/useGrid';

/** One cell of the grid: the mean, the spread or the number of runs, and each seed's value. */
defineProps<{ cell: GridCell; metric: Metric }>();
</script>

<template>
  <div class="space-y-1" :data-test="`grid-cell-${cell.id}`">
    <div class="flex items-baseline gap-2">
      <span class="font-mono text-muted">{{ cell.label }}</span>
      <SourceValue :text="formatNum(cell.mean, 'percent')" :data-ref="cell.meanRef" format="percent" />
      <SourceValue v-if="cell.seeded" :text="formatNum(cell.std, 'spread')" :data-ref="cell.stdRef" format="spread" />
      <span v-else class="text-xs text-muted">
        <SourceValue :text="formatNum(cell.runCount, 'count')" :data-ref="cell.runCountRef" format="count" />
        {{ GRID_TEXT.runs }}
      </span>
    </div>
    <div v-if="cell.seeded" class="flex flex-wrap gap-x-3 text-xs text-muted">
      <span v-for="run in cell.runs" :key="run.run" class="font-mono">
        seed {{ run.seed }}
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
    <div v-if="cell.companion" class="text-xs text-muted">
      {{ METRIC_LABELS[cell.companion.metric].name }}
      <SourceValue :text="formatNum(cell.companion.mean, 'percent')" :data-ref="cell.companion.ref" format="percent" />
    </div>
  </div>
</template>

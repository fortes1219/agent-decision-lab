<script setup lang="ts">
import { DIRECTION_LABELS, METRIC_LABELS } from '@/constants';
import { MetricSchema, type Direction, type Metric } from '@/service/schema/common';

/** What each metric counts, its English name and which way is better. */
defineProps<{ directions: Record<Metric, Direction> }>();
</script>

<template>
  <dl class="grid gap-x-4 gap-y-2 text-xs md:grid-cols-[auto_1fr]" data-test="metric-definitions">
    <template v-for="metric in MetricSchema.options" :key="metric">
      <dt>
        <span class="font-medium">{{ METRIC_LABELS[metric].name }}</span>
        <span class="ml-1 font-mono text-muted">{{ metric }}</span>
      </dt>
      <dd class="text-muted">{{ METRIC_LABELS[metric].definition }}{{ DIRECTION_LABELS[directions[metric]] }}。</dd>
    </template>
  </dl>
</template>

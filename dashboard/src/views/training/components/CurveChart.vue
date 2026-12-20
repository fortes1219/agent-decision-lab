<script setup lang="ts">
import { defineChart, dot, lineY } from '@tanstack/charts';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal';
import { computed } from 'vue';
import { DASH, DOT_RADIUS, TRAINING_TEXT } from '../constants';

type Point = { step: number; value: number; seed: string };

/** Lines by seed over the optimizer step: a solid series, an optional dashed one and chosen points. */
const props = defineProps<{
  title: string;
  solid: Point[];
  dashed?: Point[];
  points?: Point[];
  colors: { domain: string[]; range: string[] };
  height: number;
}>();

const definition = computed(() =>
  defineChart({
    marks: [
      lineY(props.solid, { x: 'step', y: 'value', z: 'seed', color: 'seed' }),
      lineY(props.dashed ?? [], { x: 'step', y: 'value', z: 'seed', color: 'seed', strokeDasharray: DASH }),
      dot(props.points ?? [], { x: 'step', y: 'value', color: 'seed', r: DOT_RADIUS })
    ],
    scales: {
      x: { scale: () => scaleLinear(), axis: { label: TRAINING_TEXT.step } },
      y: { scale: () => scaleLinear(), axis: { label: props.title } }
    },
    color: { scale: scaleOrdinal().domain(props.colors.domain).range(props.colors.range) }
  })
);
</script>

<template>
  <div class="space-y-1">
    <p class="text-sm font-medium">{{ title }}</p>
    <UChart :definition="definition" :height="height" :aria-label="title" />
  </div>
</template>

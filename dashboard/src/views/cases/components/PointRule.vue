<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatCount } from '@/format';
import { SCORING_TEXT } from '../constants';
import type { RunCount } from '../composables/scoring';

/**
 * How this one point is counted and what the rate divides by (spec 4.7): the rule, the formula, and
 * each side's run counts, read from the exported results.
 */
defineProps<{ counts: RunCount[]; version: string; columns: readonly boolean[] }>();
</script>

<template>
  <div class="space-y-2 text-sm" data-test="point-rule">
    <p class="text-base font-semibold">{{ SCORING_TEXT.pointTitle }}</p>
    <p>{{ SCORING_TEXT.pointRule }}</p>
    <p class="font-medium">{{ SCORING_TEXT.pointRate }}</p>
    <ul class="space-y-1">
      <li v-for="(count, index) in counts" :key="count.id" :data-test="`run-count-${count.id}`">
        <span class="mr-2 font-semibold"
          >{{ count.name }}<span v-if="columns[index] && version" class="ml-1">{{ version }}</span></span
        >
        <SourceValue :text="formatCount(count.exact)" :data-ref="count.ref('exact')" format="count" />
        {{ SCORING_TEXT.pointCount }}
        <SourceValue :text="formatCount(count.total)" :data-ref="count.ref('total')" format="count" />
        {{ SCORING_TEXT.pointUnit }}
      </li>
    </ul>
    <p class="text-muted">{{ SCORING_TEXT.pointSource }}</p>
  </div>
</template>

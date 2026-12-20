<script setup lang="ts">
import type { runViewOf } from '@/composables/decision';
import { ROW_FRAME } from '../constants';

/**
 * One model's row under the test item: who answered, what it decided in plain words, and its verdict
 * with symbol, score and words, so the colour is never the only cue (spec section 7).
 */
defineProps<{
  name: string;
  verdict: { label: string; icon: string; color: 'success' | 'error' | 'neutral'; score: string; panel: string };
  view?: ReturnType<typeof runViewOf>;
  /** Said in place of the decision, such as how many versions' outputs are read. */
  text?: string;
}>();
</script>

<template>
  <div :class="[ROW_FRAME, verdict.panel]">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm font-semibold">{{ name }}</p>
      <UBadge :color="verdict.color" variant="subtle" :icon="verdict.icon" data-test="row-verdict"
        >{{ verdict.label }} · {{ verdict.score }}</UBadge
      >
    </div>
    <p v-if="text" class="font-semibold" data-test="row-sentence">{{ text }}</p>
    <template v-else-if="view">
      <p class="font-semibold" data-test="row-sentence">{{ view.failure?.sentence ?? view.sentence }}</p>
      <p v-if="view.failure" class="text-sm text-muted" data-test="row-failure">{{ view.failure.note }}</p>
    </template>
    <slot />
  </div>
</template>

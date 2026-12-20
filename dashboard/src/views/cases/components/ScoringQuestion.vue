<script setup lang="ts">
import { QUESTION_BAR_CLASS } from '@/constants';
import { PINNED_BAR, SCORING_TEXT } from '../constants';
import type { ScoringRead } from '../composables/scoring';

/**
 * The question and its gold answer in the dark bar, held under the top bar while the page scrolls,
 * on a phone too, so they stay in view when every detail is open (spec 4.7, 題目區). In the test
 * library's drawer it scrolls with the rest.
 */
withDefaults(defineProps<{ read: ScoringRead; pinned?: boolean }>(), { pinned: true });
</script>

<template>
  <div :class="[QUESTION_BAR_CLASS, pinned && PINNED_BAR]" data-test="scoring-question">
    <p class="text-xl font-semibold" data-test="scoring-prompt">「{{ read.prompt }}」</p>
    <p class="text-sm">
      <span class="mr-2 opacity-70">{{ SCORING_TEXT.gold }}</span>
      <span class="font-medium" data-test="scoring-gold">{{ read.gold.sentence }}</span>
    </p>
  </div>
</template>

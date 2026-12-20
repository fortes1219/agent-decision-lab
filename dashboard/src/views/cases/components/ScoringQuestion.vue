<script setup lang="ts">
import { QUESTION_BAR_CLASS } from '@/constants';
import { SCORING_TEXT } from '../constants';
import type { ScoringRead } from '../composables/scoring';

/**
 * The question and its gold answer in the dark bar, held under the top bar while the page scrolls,
 * on a phone too, so they stay in view when every detail is open (spec 4.7, 題目區).
 */
defineProps<{ read: ScoringRead }>();
</script>

<template>
  <div class="sticky top-(--ui-header-height) z-10 shadow-md" :class="QUESTION_BAR_CLASS" data-test="scoring-question">
    <p class="text-xl font-semibold" data-test="scoring-prompt">「{{ read.prompt }}」</p>
    <p class="text-sm">
      <span class="mr-2 opacity-70">{{ SCORING_TEXT.gold }}</span>
      <span class="font-medium" data-test="scoring-gold">{{ read.gold.sentence }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import WrittenCall from '@/components/WrittenCall.vue';
import { QUESTION_BAR_CLASS } from '@/constants';
import { SCORING_TEXT } from '../constants';
import type { ScoringRead } from '../composables/scoring';

/** The question in the dark bar with the gold answer in words, then the gold calls the outputs are checked against. */
defineProps<{ read: ScoringRead }>();
</script>

<template>
  <div class="space-y-3">
    <div :class="QUESTION_BAR_CLASS">
      <p class="text-xl font-semibold" data-test="scoring-prompt">「{{ read.prompt }}」</p>
      <p class="text-sm">
        <span class="mr-2 opacity-70">{{ SCORING_TEXT.gold }}</span>
        <span class="font-medium" data-test="scoring-gold">{{ read.gold.sentence }}</span>
      </p>
    </div>
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-test="scoring-gold-calls">
      <span class="text-sm text-muted">{{ SCORING_TEXT.goldCalls }}</span>
      <WrittenCall v-for="(call, index) in read.gold.calls" :key="index" :call="call" />
    </div>
  </div>
</template>

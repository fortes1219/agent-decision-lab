<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import { QUESTION_BAR_CLASS } from '@/constants';
import type { AppError } from '@/service/error';
import { OVERVIEW_TEXT } from '../constants';
import type { Decision } from '../composables/decision';
import DecisionSide from './DecisionSide.vue';

/**
 * One item, two decisions (spec 4.1, item 2): the question in the dark bar with the gold answer, the
 * two sides at equal width, and the pair's outcome. On a phone: question, gold, B, D, then the outcome.
 */
defineProps<{ decision: Decision; error?: AppError | null; scorable?: boolean; scoreId?: string }>();
const emit = defineEmits<{ retry: []; score: [button: HTMLElement] }>();

/** The button goes with the event, so the way back can put the focus on it again. */
const onScore = (event: MouseEvent) => event.currentTarget instanceof HTMLElement && emit('score', event.currentTarget);
</script>

<template>
  <UCard data-test="decision-card" :data-item="decision.itemId" :data-status="decision.status">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="font-semibold">{{ OVERVIEW_TEXT.pair }}</p>
        <slot name="controls" />
      </div>
    </template>
    <div class="space-y-4">
      <LoadError v-if="error" :error="error" retryable @retry="$emit('retry')" />
      <div :class="QUESTION_BAR_CLASS">
        <p class="text-xl font-semibold" data-test="decision-prompt">「{{ decision.prompt ?? decision.summary }}」</p>
        <p v-if="decision.gold" class="text-sm">
          <span class="mr-2 opacity-70">{{ OVERVIEW_TEXT.gold }}</span>
          <span class="font-medium" data-test="decision-gold">{{ decision.gold.sentence }}</span>
        </p>
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <DecisionSide v-for="side in decision.sides" :key="side.id" :side="side" />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm" data-test="decision-outcome">
          {{ decision.validity }}
          <UBadge
            :color="decision.style.color"
            variant="subtle"
            :icon="decision.style.icon"
            class="mx-1"
            data-test="decision-status"
            >{{ decision.style.label }}</UBadge
          >
          <strong>{{ decision.outcome }}</strong>
        </p>
        <UButton
          v-if="scorable"
          :id="scoreId"
          trailing-icon="i-lucide-arrow-right"
          data-test="score-item"
          @click="onScore"
          >{{ OVERVIEW_TEXT.scoring }}</UButton
        >
      </div>
    </div>
  </UCard>
</template>

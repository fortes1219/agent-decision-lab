<script setup lang="ts">
import { ANSWER_TEXT } from '../constants';
import type { Answer } from '../composables/answers';

/**
 * The original model and the fine-tuned version side by side (spec 4.7): each says what it did, its
 * score and why. The version buttons come right after the fine-tuned column, also on a phone.
 */
defineProps<{ answers: Answer[]; version: string; columns: readonly boolean[] }>();

const SIDES = ['baseline', 'candidate'] as const;
</script>

<template>
  <div class="grid gap-4 md:grid-cols-2 [&>*]:min-w-0" data-test="answers">
    <section
      v-for="(answer, index) in answers"
      :key="answer.id"
      class="space-y-3 rounded-lg border border-default p-4"
      :class="answer.verdict.panel"
      :data-test="`answer-${SIDES[index]}`"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-lg font-semibold" :data-test="`answer-name-${SIDES[index]}`">
          {{ answer.name }}<span v-if="columns[index] && version" class="ml-2 text-muted">{{ version }}</span>
        </p>
        <UBadge
          :color="answer.verdict.color"
          variant="subtle"
          :icon="answer.verdict.icon"
          size="lg"
          :data-test="`answer-score-${SIDES[index]}`"
          >{{ answer.verdict.label }} · {{ answer.verdict.score }}</UBadge
        >
      </div>
      <template v-if="answer.view">
        <div>
          <p class="text-xs text-muted">{{ ANSWER_TEXT.did }}</p>
          <p class="font-medium" :data-test="`answer-did-${SIDES[index]}`">
            {{ answer.view.failure?.sentence ?? answer.view.sentence }}
          </p>
        </div>
        <div>
          <p class="text-xs text-muted">{{ ANSWER_TEXT.why }}</p>
          <p :data-test="`answer-why-${SIDES[index]}`">{{ answer.why }}</p>
        </div>
      </template>
      <p v-else class="text-sm text-muted" :data-test="`answer-loading-${SIDES[index]}`">{{ ANSWER_TEXT.loading }}</p>
      <div v-if="index && $slots.versions" class="border-t border-default pt-3"><slot name="versions" /></div>
    </section>
  </div>
</template>

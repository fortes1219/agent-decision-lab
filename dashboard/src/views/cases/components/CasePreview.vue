<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import type { AppError } from '@/service/error';
import type { Scoring } from '../composables/scoring';
import { LIST_TEXT, SCORING_TEXT } from '../constants';
import AnswerSides from './AnswerSides.vue';
import ScoringQuestion from './ScoringQuestion.vue';

/** The picked item beside the list: the question, the gold answer and both sides' decisions (spec 4.7). */
defineProps<{ preview: Scoring; error?: AppError | null }>();
const emit = defineEmits<{ open: [button: HTMLElement]; retry: [] }>();
const onOpen = (event: MouseEvent) => event.currentTarget instanceof HTMLElement && emit('open', event.currentTarget);

const NO_COLUMN_VERSION = [false, false] as const;
</script>

<template>
  <div class="space-y-4" data-test="case-preview">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="flex items-center gap-2">
        <span class="font-mono font-semibold" data-test="case-preview-item">{{ preview.itemId }}</span>
        <UBadge :color="preview.status.color" variant="subtle" :icon="preview.status.icon">{{
          preview.status.label
        }}</UBadge>
      </p>
      <UButton size="sm" trailing-icon="i-lucide-arrow-right" data-test="case-open" @click="onOpen">{{
        LIST_TEXT.open
      }}</UButton>
    </div>
    <p class="sr-only" aria-live="polite" data-test="case-live">{{ LIST_TEXT.live(preview.itemId) }}</p>
    <LoadError v-if="error" :error="error" retryable @retry="$emit('retry')" />
    <ScoringQuestion v-else-if="preview.read" :read="preview.read" />
    <p v-else class="text-sm text-muted" data-test="case-preview-loading">{{ SCORING_TEXT.loading }}</p>
    <AnswerSides :answers="preview.answers" version="" :columns="NO_COLUMN_VERSION" />
  </div>
</template>

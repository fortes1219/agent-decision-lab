<script setup lang="ts">
import { computed } from 'vue';
import LoadError from '@/components/LoadError.vue';
import SourceValue from '@/components/SourceValue.vue';
import { FIRST_SCREEN_SCORE_ID } from '@/constants';
import { formatNum } from '@/format';
import type { AppError } from '@/service/error';
import { GUIDE_TEXT, TUNED_TEXT } from '../constants';
import type { Exam, ScoreTarget } from '../composables/guide';
import ExamRow from './ExamRow.vue';

/**
 * The right card (spec 4.1, item 3): a test item as it was written and its gold answer, then the base
 * model's row and the fine-tuned row, then the way into the scoring and to the regressed item.
 */
const props = defineProps<{
  exam: Exam;
  count?: { value: number; ref: string };
  error?: AppError | null;
  /** Whether the scoring is on the page, so its buttons lead somewhere. */
  scorable: boolean;
  regressed?: ScoreTarget;
}>();
const emit = defineEmits<{ retry: []; score: [target: ScoreTarget, button: HTMLElement] }>();

/** The button goes with the event, so the way back can put the focus on it again. */
const scoreOf = (target: ScoreTarget) => (event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('score', target, event.currentTarget);

/** What the fine-tuned row says in place of one shared decision. */
const tunedText = computed(() => {
  const { state, loaded, correct, total } = props.exam.tuned;
  return {
    loading: TUNED_TEXT.loading(loaded, total),
    same: undefined,
    different: TUNED_TEXT.different(correct, total)
  }[state];
});
</script>

<template>
  <UCard data-test="guide-exam" :data-item="exam.itemId" :data-status="exam.target.status" class="h-full">
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm font-semibold text-primary">{{ GUIDE_TEXT.examStep }}</p>
        <UBadge v-if="count" color="neutral" variant="outline" data-test="exam-split"
          >{{ GUIDE_TEXT.examSplit
          }}<SourceValue :text="formatNum(count.value, 'count')" :data-ref="count.ref" format="count" />{{
            GUIDE_TEXT.oneOf
          }}</UBadge
        >
      </div>
      <LoadError v-if="error" :error="error" retryable @retry="$emit('retry')" />
      <template v-if="exam.prompt">
        <p class="text-lg font-semibold sm:text-2xl" data-test="exam-prompt">「{{ exam.prompt }}」</p>
        <p class="text-sm">
          <span class="mr-2 text-muted">{{ GUIDE_TEXT.gold }}</span>
          <span class="font-semibold" data-test="exam-gold">{{ exam.gold }}</span>
        </p>
      </template>
      <p v-else-if="!error" class="text-sm text-muted" data-test="exam-loading">{{ GUIDE_TEXT.loading }}</p>
      <div class="space-y-2">
        <ExamRow
          :name="GUIDE_TEXT.baseline"
          :verdict="exam.baseline.verdict"
          :view="exam.baseline.view"
          data-test="row-baseline"
        />
        <ExamRow
          :name="GUIDE_TEXT.tuned"
          :verdict="exam.tuned.verdict"
          :view="exam.tuned.state === 'same' ? exam.tuned.view : undefined"
          :text="tunedText"
          :data-state="exam.tuned.state"
          data-test="row-tuned"
        >
          <p v-if="exam.tuned.state === 'same'" class="text-sm text-muted" data-test="tuned-same">
            {{ TUNED_TEXT.same(exam.tuned.total) }}
          </p>
          <UButton
            v-if="exam.tuned.state === 'different' && scorable"
            variant="link"
            size="sm"
            class="p-0"
            trailing-icon="i-lucide-arrow-right"
            data-test="tuned-compare"
            @click="scoreOf(exam.target)($event)"
            >{{ GUIDE_TEXT.compare }}</UButton
          >
        </ExamRow>
      </div>
      <div v-if="scorable" class="flex flex-wrap items-center gap-3">
        <UButton
          :id="FIRST_SCREEN_SCORE_ID"
          size="lg"
          trailing-icon="i-lucide-arrow-right"
          data-test="score-item"
          @click="scoreOf(exam.target)($event)"
          >{{ exam.scoreLabel }}</UButton
        >
        <UButton
          v-if="regressed"
          variant="ghost"
          color="neutral"
          trailing-icon="i-lucide-arrow-down-right"
          data-test="score-regressed"
          @click="scoreOf(regressed)($event)"
          >{{ GUIDE_TEXT.regressed }}</UButton
        >
      </div>
    </div>
  </UCard>
</template>

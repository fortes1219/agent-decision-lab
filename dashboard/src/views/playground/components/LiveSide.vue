<script setup lang="ts">
import { computed } from 'vue';
import { labelOf, sentencesOf } from '@/composables/decision';
import { MissingInfoSchema } from '@/service/schema/common';
import { formatCount } from '@/format';
import { doneCallsOf, isOpen, missingOf, type SideState } from '../composables/live';
import { FAILURE_LABELS, LIVE_TEXT, MISSING_LABELS } from '../constants';

/** One side of the live comparison: its model, where it is, and what it decided. */
const props = defineProps<{ label: string; side: SideState; busy: boolean }>();
const emit = defineEmits<{ retry: []; cancel: [] }>();

const step = computed(() => props.side.step);
const calls = computed(() => doneCallsOf(step.value));
const missing = computed(() =>
  (missingOf(props.side) ?? []).map(item => labelOf(MissingInfoSchema, MISSING_LABELS, item)).join('、')
);
const tokensOf = (count: number | null) => (count === null ? '—' : formatCount(count));
const ms = (value: number) => LIVE_TEXT.ms(formatCount(Math.round(value)));
const open = computed(() => isOpen(step.value));
</script>

<template>
  <div class="space-y-3 rounded-lg border border-default p-4" data-test="live-side">
    <div class="space-y-1">
      <p class="font-medium">{{ label }}</p>
      <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
        <UBadge color="neutral" variant="subtle" size="sm">{{ LIVE_TEXT.modelOnly }}</UBadge>
        <span>{{ LIVE_TEXT.setting }}</span>
      </div>
    </div>
    <p v-if="side.conversation" class="text-xs whitespace-pre-wrap text-muted">
      {{ LIVE_TEXT.conversation }}：{{ side.conversation }}
    </p>

    <p v-if="step.type === 'idle'" class="text-sm text-muted">{{ LIVE_TEXT.waiting }}</p>
    <div v-else-if="open" class="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
      <UIcon name="i-lucide-loader" class="animate-spin" />
      <span v-if="step.type === 'started'">{{ LIVE_TEXT.running(ms(step.queued_ms)) }}</span>
      <span v-else>{{ LIVE_TEXT.queued }}</span>
      <UButton size="xs" variant="ghost" color="neutral" @click="emit('cancel')">{{ LIVE_TEXT.cancel }}</UButton>
    </div>
    <div v-else-if="step.type === 'failed' || step.type === 'cancelled'" class="space-y-2" data-test="live-failed">
      <p class="text-sm text-error">{{ FAILURE_LABELS[step.type === 'failed' ? step.reason : 'cancelled'] }}</p>
      <UButton size="sm" variant="soft" icon="i-lucide-rotate-ccw" :disabled="busy" @click="emit('retry')">{{
        LIVE_TEXT.retry
      }}</UButton>
    </div>
    <div v-else-if="step.type === 'done'" class="space-y-2" data-test="live-done">
      <UBadge v-if="!calls" color="error" variant="subtle" data-test="live-format-error">{{
        step.truncated ? LIVE_TEXT.truncated(tokensOf(step.output_tokens)) : LIVE_TEXT.formatError
      }}</UBadge>
      <p v-else class="text-sm">{{ sentencesOf(calls) }}</p>
      <p v-if="missing" class="text-sm">
        <span class="text-muted">{{ LIVE_TEXT.missing }}：</span>{{ missing }}
      </p>
      <div>
        <p class="text-xs text-muted">{{ LIVE_TEXT.raw }}</p>
        <p class="font-mono text-xs break-all whitespace-pre-wrap">{{ step.raw }}</p>
      </div>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
        <dt class="text-muted">{{ LIVE_TEXT.inputTokens }}</dt>
        <dd class="tabular-nums">{{ tokensOf(step.input_tokens) }}</dd>
        <dt class="text-muted">{{ LIVE_TEXT.queuedTime }}</dt>
        <dd class="tabular-nums">{{ ms(step.queued_ms) }}</dd>
        <dt class="text-muted">{{ LIVE_TEXT.inferTime }}</dt>
        <dd class="tabular-nums">{{ ms(step.infer_ms) }}</dd>
      </dl>
    </div>
  </div>
</template>

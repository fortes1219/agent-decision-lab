<script setup lang="ts">
import { computed, onActivated, useTemplateRef, watch } from 'vue';
import { formatCount } from '@/format';
import { isLanding, landOn } from '../composables/handoff';
import { useLiveCompare } from '../composables/useLiveCompare';
import { EXAMPLES, LIVE_STATES, LIVE_TEXT, QUESTION_ROWS, SIDE_ORDER, SIDES_LAYOUT } from '../constants';
import LiveSide from './LiveSide.vue';

/** The live comparison: its state when it cannot be used, else the question, both sides and the supplement. */
const live = useLiveCompare();
const { availability, ready, question, supplement, notice, sides, asking, busy, remaining, comparison } = live;

const blocked = computed(() => (availability.value === 'ready' ? undefined : LIVE_STATES[availability.value]));
const labelOf = (id: string) => ready.value?.models.find(model => model.id === id)?.label ?? id;
const left = computed(() =>
  remaining.value === null || remaining.value === undefined
    ? LIVE_TEXT.unlimited
    : LIVE_TEXT.remaining(formatCount(remaining.value))
);
const canAsk = computed(() => !busy.value && question.value.trim().length > 0);

/** A question brought from another screen: the box takes the focus as soon as it is shown. */
const box = useTemplateRef('box');
const land = () => landOn(box.value?.textareaRef);
watch([isLanding, () => box.value?.textareaRef], land, { flush: 'post' });
onActivated(land);
const supplementNote = computed(() =>
  asking.value.length > 1 ? LIVE_TEXT.shared : LIVE_TEXT.oneSide(asking.value.map(labelOf).join(''))
);
const COMPARISON_TEXT = { differ: LIVE_TEXT.differ, same: LIVE_TEXT.same, different: LIVE_TEXT.different };
</script>

<template>
  <UAlert
    v-if="blocked"
    color="neutral"
    variant="subtle"
    :icon="blocked.icon"
    :title="blocked.title"
    :description="blocked.note"
    data-test="live-state"
  />
  <div v-else class="space-y-4" data-test="live-compare">
    <p class="text-sm">{{ LIVE_TEXT.scope }}</p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm text-muted">{{ LIVE_TEXT.examples }}</span>
      <UButton
        v-for="example in EXAMPLES"
        :key="example.label"
        size="xs"
        variant="soft"
        color="neutral"
        @click="question = example.text"
        >{{ example.label }}</UButton
      >
    </div>
    <UTextarea
      ref="box"
      v-model="question"
      :rows="QUESTION_ROWS"
      :maxlength="ready?.max_input_chars"
      :placeholder="LIVE_TEXT.placeholder"
      class="w-full"
      data-test="live-question"
    />
    <div class="flex flex-wrap items-center gap-3">
      <UButton icon="i-lucide-send" :disabled="!canAsk" :loading="busy" data-test="live-send" @click="live.ask">{{
        LIVE_TEXT.send
      }}</UButton>
      <span class="text-sm text-muted" data-test="live-remaining">{{ left }}</span>
    </div>
    <p v-if="notice" class="text-sm text-warning" role="status" data-test="live-notice">{{ notice }}</p>

    <div :class="SIDES_LAYOUT">
      <LiveSide
        v-for="id in SIDE_ORDER"
        :key="id"
        :label="labelOf(id)"
        :side="sides[id]"
        :busy="busy"
        @retry="live.retry(id)"
        @cancel="live.cancel"
      />
    </div>
    <p v-if="comparison" class="text-sm font-medium" data-test="live-comparison">{{ COMPARISON_TEXT[comparison] }}</p>

    <div v-if="asking.length && !busy" class="space-y-2 rounded-lg bg-elevated p-4" data-test="live-supplement">
      <p class="text-sm">{{ supplementNote }}</p>
      <UTextarea v-model="supplement" :rows="1" :placeholder="LIVE_TEXT.supplementPlaceholder" class="w-full" />
      <UButton size="sm" :disabled="!supplement.trim()" @click="live.answer">{{ LIVE_TEXT.supplementSend }}</UButton>
    </div>
  </div>
</template>

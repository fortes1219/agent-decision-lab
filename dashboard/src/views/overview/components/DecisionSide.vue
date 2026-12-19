<script setup lang="ts">
import WrittenCall from '@/components/WrittenCall.vue';
import type { DecisionSide } from '@/composables/decision';
import { OVERVIEW_TEXT, SIDE_CLASS } from '../constants';

/**
 * One model's decision on the item: its verdict at once, then once the detail is read, what it decided
 * in plain words, written as calls, and its raw output as plain text.
 */
defineProps<{ side: DecisionSide }>();
</script>

<template>
  <div :class="[SIDE_CLASS, side.verdict.panel]" :data-test="`side-${side.id}`" :data-exact="String(side.exact)">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <p class="text-sm font-semibold">
        <span class="mr-2">{{ side.id }}</span>{{ side.model
        }}<template v-if="side.setting"> ＋ {{ side.setting }}</template>
        <span class="ml-1 font-mono text-xs font-normal text-muted">{{ side.run }}</span>
      </p>
      <UBadge :color="side.verdict.color" variant="subtle" :icon="side.verdict.icon" data-test="side-verdict"
        >{{ side.verdict.label }} · {{ side.verdict.score }}</UBadge
      >
    </div>
    <template v-if="side.detail">
      <p class="text-lg font-semibold" data-test="side-sentence">
        {{ side.detail.failure?.sentence ?? side.detail.sentence }}
      </p>
      <p v-if="side.detail.failure" class="text-sm text-muted" data-test="side-failure">
        {{ side.detail.failure.note }}
      </p>
      <WrittenCall v-for="(call, index) in side.detail.calls" :key="index" :call="call" />
      <UCollapsible>
        <UButton
          variant="link"
          color="neutral"
          size="xs"
          class="p-0"
          trailing-icon="i-lucide-chevron-down"
          data-test="side-raw-toggle"
          >{{ OVERVIEW_TEXT.rawOutput }}</UButton
        >
        <template #content>
          <pre
            class="mt-1 max-h-40 overflow-auto rounded bg-elevated p-2 font-mono text-xs whitespace-pre-wrap break-all"
            data-test="side-raw"
            >{{ side.detail.output }}</pre>
        </template>
      </UCollapsible>
    </template>
    <p v-else class="text-sm text-muted" data-test="side-loading">{{ OVERVIEW_TEXT.loading }}</p>
  </div>
</template>

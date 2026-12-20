<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { BAR_INDICATORS, BAR_TRACK, WHOLE_TEXT } from '../constants';
import type { Totals } from '../composables/useTotals';

/**
 * The whole test set, apart from the single item (spec 4.1, item 4): the base model's rate and the
 * versions' average on one 0–100% scale, and the observed difference, with the way to the whole results.
 */
defineProps<{ totals: Totals }>();
defineEmits<{ results: [] }>();
</script>

<template>
  <section class="space-y-4 rounded-xl bg-night p-6 text-white" data-test="whole-result">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="space-y-1">
        <p class="text-sm font-semibold text-brand-200">{{ WHOLE_TEXT.step }}</p>
        <p class="text-lg font-semibold">
          <SourceValue :text="formatNum(totals.count.value, 'count')" :data-ref="totals.count.ref" format="count" />{{
            WHOLE_TEXT.question
          }}
        </p>
      </div>
      <UButton
        color="neutral"
        variant="outline"
        trailing-icon="i-lucide-arrow-right"
        data-test="to-results"
        @click="$emit('results')"
        >{{ WHOLE_TEXT.toResults }}</UButton
      >
    </div>
    <div class="grid gap-4 wide:grid-cols-[1fr_1fr_auto] wide:items-end">
      <div v-for="(bar, index) in totals.bars" :key="bar.id" class="space-y-1" :data-test="`whole-bar-${bar.id}`">
        <div class="flex items-baseline justify-between gap-2 text-sm">
          <span v-if="index">
            {{ WHOLE_TEXT.tunedBefore
            }}<SourceValue :text="formatNum(bar.runs, 'count')" :data-ref="bar.refs.runs" format="count" />{{
              WHOLE_TEXT.tunedAfter
            }}
          </span>
          <span v-else>{{ WHOLE_TEXT.baseline }}</span>
          <span class="text-2xl font-semibold">
            <SourceValue :text="formatNum(bar.mean, 'percent')" :data-ref="bar.refs.mean" format="percent" />
          </span>
        </div>
        <UProgress
          v-if="typeof bar.mean === 'number'"
          :model-value="bar.mean"
          :max="1"
          :ui="{ base: BAR_TRACK, indicator: BAR_INDICATORS[index] }"
          size="md"
        />
      </div>
      <p class="text-sm" data-test="whole-diff">
        {{ WHOLE_TEXT.diff }}
        <span class="text-2xl font-semibold">
          <SourceValue
            :text="formatNum(totals.diff.value, 'pp')"
            :data-ref="totals.diffRefs.diff"
            format="pp"
            :source="totals.diff.source"
          />
        </span>
        <span class="block text-xs text-white/70">{{ WHOLE_TEXT.diffNote }}</span>
      </p>
    </div>
  </section>
</template>

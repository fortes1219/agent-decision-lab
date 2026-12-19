<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { BAR_COLORS, OVERVIEW_TEXT, WHOLE_SET_TEXT } from '../constants';
import type { Totals } from '../composables/useTotals';

/**
 * The whole test set, apart from the single item (spec 4.1, item 4): both rates as bars on one 0–100%
 * scale, the observed difference, how many runs each side averages and the interval.
 */
defineProps<{ totals: Totals }>();
</script>

<template>
  <UCard data-test="whole-set">
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="space-y-1">
          <UBadge color="neutral" variant="outline" size="sm">{{ OVERVIEW_TEXT.wholeSet }}</UBadge>
          <p class="text-lg font-semibold">
            <SourceValue :text="formatNum(totals.count.value, 'count')" :data-ref="totals.count.ref" format="count" />{{
              WHOLE_SET_TEXT.question
            }}
          </p>
        </div>
        <span class="text-lg font-semibold text-primary" data-test="whole-set-diff">
          <SourceValue
            :text="formatNum(totals.diff.value, 'pp')"
            :data-ref="totals.diffRefs.diff"
            format="pp"
            :source="totals.diff.source"
          />
        </span>
      </div>
      <div v-for="(bar, index) in totals.bars" :key="bar.id" class="space-y-1" :data-test="`whole-set-bar-${bar.id}`">
        <div class="flex items-baseline justify-between text-sm">
          <span
            ><span class="mr-2">{{ bar.id }}</span
            >{{ bar.model }}</span
          >
          <span class="font-semibold">
            <SourceValue :text="formatNum(bar.mean, 'percent')" :data-ref="bar.refs.mean" format="percent" />
          </span>
        </div>
        <UProgress
          v-if="typeof bar.mean === 'number'"
          :model-value="bar.mean"
          :max="1"
          :color="BAR_COLORS[index]"
          size="md"
        />
      </div>
      <p class="text-xs text-muted">
        <template v-if="totals.setting">{{ WHOLE_SET_TEXT.sameSetting(totals.setting) }}</template>
        <template v-for="(bar, index) in totals.bars" :key="bar.id">
          {{ bar.id }} {{ index ? WHOLE_SET_TEXT.averages : WHOLE_SET_TEXT.ranOnce }}
          <SourceValue :text="formatNum(bar.runs, 'count')" :data-ref="bar.refs.runs" format="count" />
          {{ index ? WHOLE_SET_TEXT.seeds : WHOLE_SET_TEXT.times }}
        </template>
        {{ WHOLE_SET_TEXT.interval }}
        <SourceValue :text="formatNum(totals.diff.low, 'pp')" :data-ref="totals.diffRefs.low" format="pp" />
        {{ WHOLE_SET_TEXT.to }}
        <SourceValue :text="formatNum(totals.diff.high, 'pp')" :data-ref="totals.diffRefs.high" format="pp" />{{
          WHOLE_SET_TEXT.end
        }}
      </p>
    </div>
  </UCard>
</template>

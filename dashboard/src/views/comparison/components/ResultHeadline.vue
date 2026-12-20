<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { RESULTS_TEXT } from '../constants';
import type { Headline } from '../composables/useResults';

/**
 * The three numbers (spec 4.2, item 1): the original model's rate and items right, the versions'
 * average, and how far apart they are, written as the two rates subtracted.
 */
defineProps<{ headline: Headline }>();
</script>

<template>
  <div class="grid gap-4 md:grid-cols-3" data-test="result-headline">
    <div class="rounded-lg border border-default p-4" data-test="headline-baseline">
      <p class="text-sm text-muted">{{ headline.baseline.name }}</p>
      <p class="text-3xl font-bold">
        <SourceValue
          :text="formatNum(headline.baseline.value, 'percent')"
          :data-ref="headline.baseline.ref"
          format="percent"
        />
      </p>
      <p v-for="count in headline.baseline.counts" :key="count.run" class="text-sm">
        {{ RESULTS_TEXT.correct }}
        <SourceValue :text="formatNum(count.exact, 'count')" :data-ref="count.refs.exact" format="count" />{{
          RESULTS_TEXT.of
        }}<SourceValue :text="formatNum(count.total, 'count')" :data-ref="count.refs.total" format="count" />
        {{ RESULTS_TEXT.items }}
      </p>
    </div>
    <div class="rounded-lg border border-default p-4" data-test="headline-average">
      <p class="text-sm text-muted">{{ headline.average.name }} · {{ RESULTS_TEXT.average }}</p>
      <p class="text-3xl font-bold">
        <SourceValue
          :text="formatNum(headline.average.value, 'percent')"
          :data-ref="headline.average.ref"
          format="percent"
        />
      </p>
    </div>
    <div v-if="headline.diff" class="rounded-lg bg-night p-4 text-white" data-test="headline-diff">
      <p class="text-sm text-white/70">{{ RESULTS_TEXT.diff }}</p>
      <p class="text-3xl font-bold">
        <SourceValue
          :text="formatNum(headline.diff.value, 'pp')"
          :data-ref="headline.diff.ref"
          format="pp"
          :source="headline.diff.source"
        />
      </p>
      <p class="text-sm text-white/80" data-test="headline-subtraction">
        <SourceValue
          :text="formatNum(headline.average.value, 'percent')"
          :data-ref="headline.average.ref"
          format="percent"
        />
        {{ RESULTS_TEXT.minus }}
        <SourceValue
          :text="formatNum(headline.baseline.value, 'percent')"
          :data-ref="headline.baseline.ref"
          format="percent"
        />
      </p>
    </div>
  </div>
</template>

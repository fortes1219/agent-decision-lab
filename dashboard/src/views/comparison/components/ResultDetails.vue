<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import type { Source } from '@/service/schema/common';
import { RESULTS_TEXT } from '../constants';

/**
 * How the results were measured (spec 4.2, item 3), folded away until asked for: the statistics, the
 * raw report, the grid's codes and, in the slot, each run's settings and the deeper tables.
 */
defineProps<{
  method?: {
    resamples: { value: number; ref: string };
    valid: { value: number; ref: string };
    source: Source;
  };
  codes: { id: string; label: string; plain: string }[];
}>();
</script>

<template>
  <UCollapsible class="rounded-lg border border-default" data-test="result-details">
    <UButton
      variant="ghost"
      color="neutral"
      block
      class="justify-between px-4 py-3"
      trailing-icon="i-lucide-chevron-down"
      data-test="result-details-toggle"
    >
      <span class="text-left">
        <span class="block font-semibold">{{ RESULTS_TEXT.details }}</span>
        <span class="block text-xs font-normal text-muted">{{ RESULTS_TEXT.detailsNote }}</span>
      </span>
    </UButton>
    <template #content>
      <div class="space-y-6 border-t border-default p-4 text-sm" data-test="result-details-content">
        <div v-if="method" class="space-y-1" data-test="result-method">
          <p>
            {{ RESULTS_TEXT.method
            }}<SourceValue
              :text="formatNum(method.resamples.value, 'count')"
              :data-ref="method.resamples.ref"
              format="count"
            />{{ RESULTS_TEXT.methodValid
            }}<SourceValue
              :text="formatNum(method.valid.value, 'count')"
              :data-ref="method.valid.ref"
              format="count"
            />{{ RESULTS_TEXT.methodAfter }}
          </p>
          <p class="text-muted wrap-anywhere">
            {{ RESULTS_TEXT.report }}
            <span class="font-mono">{{ method.source.file }} · {{ method.source.field }}</span>
          </p>
        </div>
        <div class="space-y-1" data-test="result-codes">
          <p class="font-medium">{{ RESULTS_TEXT.codes }}</p>
          <p v-for="code in codes" :key="code.id" class="text-muted">
            <span class="font-mono">{{ code.id }}</span> {{ code.plain }}（{{ code.label }}）
          </p>
        </div>
        <slot />
      </div>
    </template>
  </UCollapsible>
</template>

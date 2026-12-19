<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatCount } from '@/format';
import { FORMAT_GAP_TEXT, OVERVIEW_TEXT } from '../constants';
import type { Totals } from '../composables/useTotals';

/**
 * Why a valid JSON is not enough: the baseline's items that passed the schema, the items it got
 * exactly right, and the valid ones that were still wrong, all counted item by item by the exporter.
 */
defineProps<{ counts: NonNullable<Totals['baselineCounts']> }>();
defineEmits<{ grid: [] }>();
</script>

<template>
  <UCard data-test="format-gap">
    <div class="space-y-4">
      <p class="text-lg font-semibold">{{ OVERVIEW_TEXT.formatGap }}</p>
      <div class="flex items-end justify-between gap-3">
        <div>
          <p class="text-xs text-muted">{{ counts.cell }} {{ FORMAT_GAP_TEXT.valid }}</p>
          <p class="text-2xl font-semibold">
            <SourceValue :text="formatCount(counts.valid)" :data-ref="counts.ref('valid')" format="count" /> /
            <SourceValue :text="formatCount(counts.total)" :data-ref="counts.ref('total')" format="count" />
          </p>
        </div>
        <UIcon name="i-lucide-arrow-right" class="mb-2 size-5 text-muted" />
        <div class="text-right">
          <p class="text-xs text-muted">{{ counts.cell }} {{ FORMAT_GAP_TEXT.exact }}</p>
          <p class="text-2xl font-semibold">
            <SourceValue :text="formatCount(counts.exact)" :data-ref="counts.ref('exact')" format="count" /> /
            <SourceValue :text="formatCount(counts.total)" :data-ref="counts.ref('total')" format="count" />
          </p>
        </div>
      </div>
      <p class="border-t border-default pt-3 text-sm">
        {{ FORMAT_GAP_TEXT.gapBefore }}
        <span class="font-semibold text-error">
          <SourceValue
            :text="formatCount(counts.valid_not_exact)"
            :data-ref="counts.ref('valid_not_exact')"
            format="count"
          />
        </span>
        {{ FORMAT_GAP_TEXT.gapAfter }}
      </p>
      <UButton
        variant="link"
        class="p-0"
        trailing-icon="i-lucide-arrow-right"
        data-test="to-grid"
        @click="$emit('grid')"
        >{{ OVERVIEW_TEXT.toGrid }}</UButton
      >
    </div>
  </UCard>
</template>

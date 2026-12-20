<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { GUIDE_TEXT } from '../constants';
import type { teachingOf } from '../composables/guide';

/**
 * The left card (spec 4.1, item 2): a training item as it was written, the gold answer the model was
 * taught, and the note from the config. Below the roomy breakpoint the note is left out.
 */
defineProps<{ teaching: ReturnType<typeof teachingOf>; count?: { value: number; ref: string } }>();
</script>

<template>
  <UCard data-test="guide-teaching" :data-item="teaching.itemId" class="h-full">
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm font-semibold text-primary">{{ GUIDE_TEXT.teachingStep }}</p>
        <UBadge v-if="count" color="neutral" variant="outline" data-test="teaching-split"
          >{{ GUIDE_TEXT.teachingSplit
          }}<SourceValue :text="formatNum(count.value, 'count')" :data-ref="count.ref" format="count" />{{
            GUIDE_TEXT.oneOf
          }}</UBadge
        >
      </div>
      <p class="text-lg font-semibold sm:text-2xl" data-test="teaching-prompt">「{{ teaching.prompt }}」</p>
      <div class="space-y-1 rounded-lg bg-success/10 p-4">
        <p class="text-sm text-muted">{{ GUIDE_TEXT.teachingGold }}</p>
        <p class="font-semibold" data-test="teaching-gold">{{ teaching.gold }}</p>
      </div>
      <p class="hidden text-sm text-muted roomy:flex roomy:gap-2" data-test="teaching-note">
        <UIcon name="i-lucide-lightbulb" class="mt-0.5 shrink-0" />{{ teaching.note }}
      </p>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { ANSWER_TEXT } from '../constants';

/**
 * What a reader needs only to check the scoring (spec 4.7): the scorer's steps, the raw outputs, the
 * comparison, the runs and the training seeds, folded away until asked for.
 */
defineProps<{ comparison: string }>();
</script>

<template>
  <UCollapsible class="rounded-lg border border-default" data-test="technical-details">
    <UButton
      variant="ghost"
      color="neutral"
      block
      class="justify-between px-4 py-3"
      trailing-icon="i-lucide-chevron-down"
      data-test="details-toggle"
    >
      <span class="text-left">
        <span class="block font-semibold">{{ ANSWER_TEXT.details }}</span>
        <span class="block text-xs font-normal text-muted">{{ ANSWER_TEXT.detailsNote }}</span>
      </span>
    </UButton>
    <template #content>
      <div class="space-y-6 border-t border-default p-4" data-test="details-content">
        <p class="text-sm text-muted" data-test="details-comparison">
          {{ ANSWER_TEXT.comparison }} <span class="font-mono">{{ comparison }}</span>
        </p>
        <slot />
      </div>
    </template>
  </UCollapsible>
</template>

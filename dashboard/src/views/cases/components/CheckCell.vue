<script setup lang="ts">
import WrittenCall from '@/components/WrittenCall.vue';
import type { CheckCell } from '../composables/scoring';

/** One side's result for one check: a mark when it passed or failed, its words, and any calls. */
defineProps<{ cell: CheckCell }>();
</script>

<template>
  <div class="flex min-w-0 items-start gap-2 whitespace-normal">
    <UIcon
      v-if="cell.mark"
      :name="cell.mark.icon"
      :class="cell.mark.class"
      data-test="check-mark"
      :data-ok="String(cell.ok)"
    />
    <div class="min-w-0 space-y-1">
      <p v-if="cell.text">{{ cell.text }}</p>
      <WrittenCall v-for="(call, index) in cell.calls" :key="index" :call="call" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Status } from '@/service/schema/common';
import type { CaseList } from '../composables/caseList';
import { LIST_TEXT } from '../constants';

/** Every item and each status with how many items pass the other filters; one is chosen at a time (spec 4.7). */
defineProps<{ statuses: CaseList['statuses'] }>();
defineEmits<{ status: [status: Status | 'all'] }>();
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-2"
    role="group"
    :aria-label="LIST_TEXT.statuses"
    data-test="case-statuses"
  >
    <UButton
      v-for="status in statuses"
      :key="status.value"
      size="sm"
      :variant="status.current ? 'solid' : 'soft'"
      :color="status.current ? 'primary' : status.color"
      :icon="status.icon"
      :aria-pressed="status.current"
      :data-test="`case-status-${status.value}`"
      @click="$emit('status', status.value)"
    >
      {{ status.label }}
      <span class="tabular-nums" data-test="case-status-count">{{ status.text }}</span>
      {{ LIST_TEXT.items }}
    </UButton>
  </div>
</template>

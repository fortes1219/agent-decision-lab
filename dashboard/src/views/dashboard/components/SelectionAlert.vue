<script setup lang="ts">
import { PROBLEM_TEXT } from '../constants';
import type { SelectionProblem } from '../composables/useSelectionProblems';

/** The reasons the address's selection cannot be shown, with a reset. */
defineProps<{ problems: SelectionProblem[] }>();
defineEmits<{ reset: [] }>();
</script>

<template>
  <UAlert
    color="warning"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="PROBLEM_TEXT.title"
    :actions="[{ label: PROBLEM_TEXT.reset, color: 'warning', variant: 'solid', onClick: () => $emit('reset') }]"
    data-test="selection-problems"
  >
    <template #description>
      <ul class="list-inside list-disc">
        <li v-for="problem in problems" :key="problem.reason">{{ problem.reason }}</li>
      </ul>
    </template>
  </UAlert>
</template>

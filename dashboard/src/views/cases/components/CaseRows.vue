<script setup lang="ts">
import type { CaseList } from '../composables/caseList';
import { CASE_ROWS_HEIGHT } from '../constants';

/** The items that pass the filters, regressed first: id, summary, gold actions and status (spec 4.7). */
defineProps<{ rows: CaseList['rows'] }>();
defineEmits<{ item: [id: string] }>();
</script>

<template>
  <ul class="space-y-1 overflow-y-auto pr-1" :class="CASE_ROWS_HEIGHT" data-test="case-rows">
    <li v-for="row in rows" :key="row.id">
      <UButton
        :variant="row.current ? 'soft' : 'ghost'"
        :color="row.current ? 'primary' : 'neutral'"
        block
        class="items-start justify-start text-left"
        :aria-current="row.current ? 'true' : undefined"
        :data-test="`case-row-${row.id}`"
        @click="$emit('item', row.id)"
      >
        <span class="min-w-0 flex-1 space-y-0.5">
          <span class="flex items-center gap-2">
            <span class="font-mono text-xs">{{ row.id }}</span>
            <UBadge :color="row.status.color" variant="subtle" size="sm" :icon="row.status.icon">{{
              row.status.label
            }}</UBadge>
            <span class="text-xs text-muted">{{ row.gold }}</span>
          </span>
          <span class="block text-sm font-normal">{{ row.summary }}</span>
        </span>
      </UButton>
    </li>
  </ul>
</template>

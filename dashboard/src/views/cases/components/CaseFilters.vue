<script setup lang="ts">
import { FILTER_MENUS, ANY, type CaseList } from '../composables/caseList';
import type { FilterMenuKey } from '../composables/useCaseList';
import { LIST_TEXT } from '../constants';

/** The case list's menus (spec 4.7): comparison, seed, error tag, gold action and item kind; the test set follows the comparison. */
defineProps<{ list: CaseList }>();
defineEmits<{ comparison: [value: unknown]; seed: [value: unknown]; filter: [key: FilterMenuKey, value: unknown] }>();
</script>

<template>
  <div class="flex flex-wrap items-end gap-3" data-test="case-filters">
    <label class="flex min-w-0 flex-col gap-1 text-sm">
      <span class="text-muted">{{ LIST_TEXT.comparisonLabel }}</span>
      <USelect
        :model-value="list.comparison"
        :items="list.comparisons"
        class="w-80 max-w-full"
        data-test="case-comparison"
        @update:model-value="$emit('comparison', $event)"
      />
    </label>
    <p class="flex flex-col gap-1 text-sm">
      <span class="text-muted">{{ LIST_TEXT.split }}</span>
      <span class="py-1.5" data-test="case-split">{{ list.split }}</span>
    </p>
    <label v-if="list.seeds.length > 1" class="flex flex-col gap-1 text-sm">
      <span class="text-muted">{{ LIST_TEXT.seed }}</span>
      <USelect
        :model-value="list.seedValue"
        :items="list.seeds"
        class="w-44"
        data-test="case-seed"
        @update:model-value="$emit('seed', $event)"
      />
    </label>
    <label v-for="menu in FILTER_MENUS" :key="menu.key" class="flex flex-col gap-1 text-sm">
      <span class="text-muted">{{ menu.label }}</span>
      <USelect
        :model-value="list.chosen[menu.key] ?? ANY"
        :items="[...menu.items]"
        class="w-32"
        :data-test="`case-${menu.key}`"
        @update:model-value="$emit('filter', menu.key, $event)"
      />
    </label>
  </div>
</template>

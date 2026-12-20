<script setup lang="ts">
import { SCORING_TEXT } from '../constants';

/** The filters the address carries and how many items pass them, with a way to drop them. */
defineProps<{ filters: string[]; matching?: number }>();
defineEmits<{ clear: [] }>();
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted" data-test="filter-note">
    <UIcon name="i-lucide-filter" class="size-4" />
    <span>{{ SCORING_TEXT.filters }}：{{ filters.join(' · ') }}</span>
    <span v-if="matching !== undefined">· {{ SCORING_TEXT.matching(matching) }}</span>
    <UButton variant="link" size="sm" class="p-0" @click="$emit('clear')">{{ SCORING_TEXT.clear }}</UButton>
  </div>
</template>

<script setup lang="ts">
import { SCORING_TEXT } from '../constants';
import type { Scoring } from '../composables/scoring';
import type { shortcutsOf } from '../composables/answers';

/** The title with the item and its status, the item shortcuts, and the search (spec 4.7, 上方). */
defineProps<{ scoring: Scoring; shortcuts: ReturnType<typeof shortcutsOf> }>();
defineEmits<{ item: [id: string] }>();
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center gap-3">
      <h3 class="text-2xl font-bold" data-test="scoring-title">
        {{ SCORING_TEXT.title }}
        <span class="ml-1 font-mono text-lg font-semibold text-muted" data-test="scoring-item">{{
          scoring.itemId
        }}</span>
      </h3>
      <UBadge
        :color="scoring.status.color"
        variant="subtle"
        :icon="scoring.status.icon"
        size="lg"
        data-test="scoring-status"
        >{{ scoring.status.label }}</UBadge
      >
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        v-for="shortcut in shortcuts"
        :key="shortcut.item_id"
        size="sm"
        :variant="shortcut.current ? 'solid' : 'soft'"
        :color="shortcut.current ? 'primary' : 'neutral'"
        :aria-pressed="shortcut.current"
        :data-test="`shortcut-${shortcut.item_id}`"
        @click="$emit('item', shortcut.item_id)"
        >{{ shortcut.label }}</UButton
      >
      <slot name="search" />
    </div>
  </div>
</template>

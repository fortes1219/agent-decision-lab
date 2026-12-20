<script setup lang="ts">
import { QUESTION_BAR_CLASS } from '@/constants';
import { AGAINST_TEXT } from '../constants';

/**
 * The test item being compared, with the way back to it (spec 4.10, item 4). It stays under the top
 * bar, so it is in view beside the marked training item (spec section 3).
 */
defineProps<{ against: { itemId: string; prompt?: string; gold?: string } }>();
defineEmits<{ back: [] }>();
</script>

<template>
  <div
    :class="QUESTION_BAR_CLASS"
    class="sticky top-(--ui-header-height) z-10 shadow-md"
    data-test="against"
    :data-item="against.itemId"
  >
    <div class="space-y-1">
      <p class="text-xs opacity-70">{{ AGAINST_TEXT.label }}</p>
      <p v-if="against.prompt" class="text-lg font-semibold" data-test="against-prompt">「{{ against.prompt }}」</p>
      <p v-if="against.gold" class="text-sm">
        <span class="mr-2 opacity-70">{{ AGAINST_TEXT.gold }}</span>
        <span class="font-medium" data-test="against-gold">{{ against.gold }}</span>
      </p>
    </div>
    <UButton
      color="neutral"
      variant="solid"
      icon="i-lucide-arrow-left"
      data-test="against-back"
      @click="$emit('back')"
      >{{ AGAINST_TEXT.back }}</UButton
    >
  </div>
</template>

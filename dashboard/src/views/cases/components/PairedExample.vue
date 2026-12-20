<script setup lang="ts">
import { ANSWER_TEXT } from '../constants';
import type { Paired } from '../composables/answers';

/** The guide's training item beside the guide's test item: its text, its gold answer and a way to it (spec 4.7). */
defineProps<{ paired: Paired; linkable: boolean }>();
const emit = defineEmits<{ open: [button: HTMLElement] }>();

/** The button that left, so the way back can put the focus on it. */
const onClick = (event: MouseEvent) => event.currentTarget instanceof HTMLElement && emit('open', event.currentTarget);
</script>

<template>
  <div class="space-y-1 rounded-lg border border-default bg-elevated/50 p-3 text-sm" data-test="paired-example">
    <p class="text-xs font-semibold text-primary">{{ ANSWER_TEXT.paired }}</p>
    <p data-test="paired-prompt">「{{ paired.prompt }}」</p>
    <p>
      <span class="mr-2 text-muted">{{ ANSWER_TEXT.pairedGold }}</span>
      <span class="font-medium" data-test="paired-gold">{{ paired.gold }}</span>
    </p>
    <UButton
      v-if="linkable"
      variant="link"
      size="sm"
      class="p-0"
      trailing-icon="i-lucide-arrow-right"
      data-test="to-example"
      @click="onClick"
      >{{ ANSWER_TEXT.toExample }}</UButton
    >
  </div>
</template>

<script setup lang="ts">
import LiveCompare from './components/LiveCompare.vue';
import TracePlayer from './components/TracePlayer.vue';
import { useOrigin } from './composables/handoff';
import { PLAYGROUND_TEXT } from './constants';

/**
 * The live comparison and the recorded runs (spec 4.8). The live part needs an invitation and the
 * gateway; the recorded runs are static files and need neither. A question brought from an item's
 * scoring keeps the way back to it.
 */
const { origin, back } = useOrigin();
</script>

<template>
  <div class="space-y-8" data-test="playground">
    <div class="space-y-2">
      <p class="font-semibold">{{ PLAYGROUND_TEXT.live }}</p>
      <div
        v-if="origin"
        class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-elevated px-4 py-2"
        data-test="playground-origin"
      >
        <span class="text-sm">{{ PLAYGROUND_TEXT.from(origin.itemId) }}</span>
        <UButton
          size="sm"
          color="neutral"
          icon="i-lucide-arrow-left"
          data-test="playground-back"
          @click="back(origin)"
          >{{ PLAYGROUND_TEXT.back }}</UButton
        >
      </div>
      <LiveCompare />
    </div>
    <div class="space-y-2">
      <p class="font-semibold">{{ PLAYGROUND_TEXT.trace }}</p>
      <TracePlayer />
    </div>
  </div>
</template>

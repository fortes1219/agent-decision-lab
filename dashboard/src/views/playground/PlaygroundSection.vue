<script setup lang="ts">
import LiveCompare from './components/LiveCompare.vue';
import TracePlayer from './components/TracePlayer.vue';
import { PLAYGROUND_TEXT } from './constants';

/**
 * The live comparison and the recorded runs (spec 4.8). The live part needs an invitation and the
 * gateway; the recorded runs are static files and need neither.
 */
</script>

<template>
  <div class="space-y-8" data-test="playground">
    <div class="space-y-2">
      <p class="font-semibold">{{ PLAYGROUND_TEXT.live }}</p>
      <LiveCompare />
    </div>
    <div class="space-y-2">
      <p class="font-semibold">{{ PLAYGROUND_TEXT.trace }}</p>
      <TracePlayer />
    </div>
  </div>
</template>

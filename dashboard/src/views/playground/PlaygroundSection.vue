<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import TracePlayer from './components/TracePlayer.vue';
import { LIVE_STATES, PLAYGROUND_TEXT } from './constants';

/**
 * The live comparison and the recorded runs (spec 4.8). Without an invitation the live part says it
 * needs one; with one, the inference service is not running in this version, so it says it is offline.
 * The invitation is never shown or kept in the page's selection.
 */
const route = useRoute();
const live = computed(() => (route.query.invite === undefined ? LIVE_STATES.noInvite : LIVE_STATES.offline));
</script>

<template>
  <div class="space-y-8" data-test="playground">
    <div class="space-y-2">
      <p class="font-semibold">{{ PLAYGROUND_TEXT.live }}</p>
      <UAlert
        color="neutral"
        variant="subtle"
        :icon="live.icon"
        :title="live.title"
        :description="live.note"
        data-test="live-state"
      />
    </div>
    <div class="space-y-2">
      <p class="font-semibold">{{ PLAYGROUND_TEXT.trace }}</p>
      <TracePlayer />
    </div>
  </div>
</template>

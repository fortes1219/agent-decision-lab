<script setup lang="ts">
import type { VersionMode } from '../constants';
import type { VersionButton } from '../composables/answers';

/** One button per version, each with this item's score at that version when only one column changes (spec 4.7). */
defineProps<{ versions: VersionButton[]; mode: VersionMode }>();
defineEmits<{ version: [seed: number] }>();
</script>

<template>
  <div class="space-y-2" data-test="version-buttons">
    <p class="text-xs text-muted">{{ mode.title }}</p>
    <div class="flex flex-wrap gap-2" role="group" :aria-label="mode.title">
      <UButton
        v-for="version in versions"
        :key="version.seed"
        :variant="version.current ? 'solid' : 'outline'"
        :color="version.current ? 'primary' : 'neutral'"
        size="sm"
        :aria-pressed="version.current"
        :data-test="`version-button-${version.seed}`"
        @click="$emit('version', version.seed)"
        >{{ version.label }}</UButton
      >
    </div>
    <p class="text-xs text-muted" data-test="version-note">{{ mode.note }}</p>
  </div>
</template>

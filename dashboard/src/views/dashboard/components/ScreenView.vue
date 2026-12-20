<script setup lang="ts">
import type { Component } from 'vue';
import { SCREEN_LABELS, SCREEN_TITLE_ID, SECTION_LABELS, type ShownScreen, type ShownSection } from '@/constants';
import { sectionElementId } from '@/composables/useSelection';
import { SCRIPT_FOCUS_ONLY } from '../constants';

defineProps<{
  screen: ShownScreen;
  /** The shown sections on this screen, in page order, with their views. */
  sections: { id: ShownSection; view: Component }[];
  /** What the screen says before its sections, if anything. */
  lead?: Component;
}>();
</script>

<template>
  <!-- The hash names the screen, so a link that opens it lands here, clear of the sticky top bar. -->
  <div :id="screen" class="scroll-mt-(--ui-header-height)" :data-test="`screen-${screen}`">
    <h1
      :id="SCREEN_TITLE_ID"
      :tabindex="SCRIPT_FOCUS_ONLY"
      class="mb-2 text-sm font-semibold text-primary focus:outline-none"
      data-test="screen-title"
    >
      {{ SCREEN_LABELS[screen] }}
    </h1>
    <component :is="lead" v-if="lead" class="pb-8" />
    <section
      v-for="section in sections"
      :id="sectionElementId(section.id)"
      :key="section.id"
      class="scroll-mt-20 py-4 first-of-type:pt-0"
      :data-test="`section-${section.id}`"
    >
      <h2 v-if="lead || sections.length > 1" class="mb-4 text-lg font-semibold">{{ SECTION_LABELS[section.id] }}</h2>
      <component :is="section.view" />
    </section>
  </div>
</template>

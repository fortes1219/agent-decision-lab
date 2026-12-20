<script setup lang="ts">
import { computed, nextTick, onMounted, type Component } from 'vue';
import { useIsFetching } from '@tanstack/vue-query';
import { until } from '@vueuse/core';
import { useScrollRestoration } from 'vue-router/experimental';
import LoadError from '@/components/LoadError.vue';
import { SCREEN_OF, ShownSectionSchema, type ShownScreen, type ShownSection } from '@/constants';
import { useSelection } from '@/composables/useSelection';
import FindingsPanel from '@/views/analysis/FindingsPanel.vue';
import CaseListSection from '@/views/cases/CaseListSection.vue';
import CasesSection from '@/views/cases/CasesSection.vue';
import AblationSection from '@/views/comparison/AblationSection.vue';
import ConfusionSection from '@/views/confusion/ConfusionSection.vue';
import GridSection from '@/views/comparison/GridSection.vue';
import ExamplesSection from '@/views/examples/ExamplesSection.vue';
import OverviewSection from '@/views/overview/OverviewSection.vue';
import ConfigSection from '@/views/config/ConfigSection.vue';
import PlaygroundSection from '@/views/playground/PlaygroundSection.vue';
import ResourcesSection from '@/views/resources/ResourcesSection.vue';
import TrainingSection from '@/views/training/TrainingSection.vue';
import ResultVersion from './components/ResultVersion.vue';
import ScreenView from './components/ScreenView.vue';
import SelectionAlert from './components/SelectionAlert.vue';
import { CONTENT_WIDTH, HEADER_UI, SCREEN_FRAME } from './constants';
import { useResultVersion } from '@/composables/useResultVersion';
import { useScreenFocus } from './composables/useScreenFocus';
import { useScreenMenu } from './composables/useScreenMenu';
import { useSelectionProblems } from './composables/useSelectionProblems';

/** Each shown section's view; the others are not on the page at all. */
const SECTION_VIEWS: Record<ShownSection, Component> = {
  overview: OverviewSection,
  examples: ExamplesSection,
  grid: GridSection,
  ablation: AblationSection,
  confusion: ConfusionSection,
  training: TrainingSection,
  resources: ResourcesSection,
  caselist: CaseListSection,
  playground: PlaygroundSection,
  config: ConfigSection,
  cases: CasesSection
};

/** What a screen says before its sections. */
const SCREEN_LEADS: Partial<Record<ShownScreen, Component>> = { analysis: FindingsPanel };

const { screen } = useSelection();
const sections = computed(() =>
  ShownSectionSchema.options
    .filter(section => SCREEN_OF[section] === screen.value)
    .map(section => ({ id: section, view: SECTION_VIEWS[section] }))
);
const { version, error } = useResultVersion();
const menu = useScreenMenu();
const { problems, reset } = useSelectionProblems();
useScreenFocus();
// The window's scroll position, saved and restored per history entry (installed in main.ts). After a
// reload the page is short until the screen's data arrives, so its position is put back once nothing
// is being read.
const { scroll } = useScrollRestoration();
const fetching = useIsFetching();
onMounted(async () => {
  await until(fetching).toBe(0);
  await nextTick();
  scroll();
});
</script>

<template>
  <UHeader title="Agent Decision Lab" :ui="HEADER_UI">
    <UNavigationMenu :items="menu" data-test="screen-menu" />
    <template #right>
      <!-- On a narrow screen the version moves into the menu, so the project's name keeps its room. -->
      <ResultVersion v-if="version" :version="version" in-bar class="hidden lg:flex" />
      <UColorModeButton />
    </template>
    <template #body>
      <UNavigationMenu :items="menu" orientation="vertical" class="-mx-2.5" />
      <ResultVersion v-if="version" :version="version" class="mt-4" />
    </template>
  </UHeader>

  <UMain>
    <div :class="[SCREEN_FRAME, CONTENT_WIDTH]">
      <LoadError v-if="error" :error="error" />
      <SelectionAlert v-if="problems.length" :problems="problems" @reset="reset" />
      <!-- Screens stay alive when left, so the way back finds its button and the reader's place. -->
      <KeepAlive>
        <ScreenView :key="screen" :screen="screen" :sections="sections" :lead="SCREEN_LEADS[screen]" />
      </KeepAlive>
    </div>
  </UMain>
</template>

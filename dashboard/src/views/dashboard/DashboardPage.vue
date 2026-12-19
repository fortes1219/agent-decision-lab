<script setup lang="ts">
import type { Component } from 'vue';
import LoadError from '@/components/LoadError.vue';
import { SECTION_LABELS, type ShownSection } from '@/constants';
import CasesSection from '@/views/cases/CasesSection.vue';
import AblationSection from '@/views/comparison/AblationSection.vue';
import GridSection from '@/views/comparison/GridSection.vue';
import OverviewSection from '@/views/overview/OverviewSection.vue';
import ResultVersion from './components/ResultVersion.vue';
import { CONTENT_WIDTH } from './constants';
import SelectionAlert from './components/SelectionAlert.vue';
import { useHashScroll } from './composables/useHashScroll';
import { useResultVersion } from './composables/useResultVersion';
import { useSectionMenu } from './composables/useSectionMenu';
import { useSelectionProblems } from './composables/useSelectionProblems';

/** Each shown section's view; the others are not on the page at all. */
const SECTION_VIEWS: Record<ShownSection, Component> = {
  overview: OverviewSection,
  grid: GridSection,
  ablation: AblationSection,
  cases: CasesSection
};

const { version, error } = useResultVersion();
useHashScroll();
const { sections, items } = useSectionMenu();
const { problems, reset } = useSelectionProblems();
</script>

<template>
  <UDashboardGroup>
    <UDashboardSidebar collapsible>
      <template #header>
        <span class="font-semibold">Agent Decision Lab</span>
      </template>
      <UNavigationMenu :items="items" orientation="vertical" data-test="section-menu" />
    </UDashboardSidebar>

    <UDashboardPanel>
      <template #header>
        <UDashboardNavbar title="Agent Decision Lab">
          <template #right>
            <ResultVersion v-if="version" :version="version" />
            <UColorModeButton />
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <div :class="['mx-auto w-full', CONTENT_WIDTH]">
          <LoadError v-if="error" :error="error" />
          <SelectionAlert v-if="problems.length" :problems="problems" @reset="reset" />
          <section
            v-for="section in sections"
            :id="section"
            :key="section"
            class="scroll-mt-4 border-b border-default py-6 first:pt-0"
            :data-test="`section-${section}`"
          >
            <h2 class="mb-4 text-sm font-semibold text-muted">{{ SECTION_LABELS[section] }}</h2>
            <component :is="SECTION_VIEWS[section]" />
          </section>
        </div>
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>

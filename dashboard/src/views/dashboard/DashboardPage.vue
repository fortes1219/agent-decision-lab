<script setup lang="ts">
import type { Component } from 'vue';
import LoadError from '@/components/LoadError.vue';
import { SECTION_LABELS } from '@/constants';
import type { Section } from '@/service/schema/findings';
import AblationSection from '@/views/comparison/AblationSection.vue';
import GridSection from '@/views/comparison/GridSection.vue';
import OverviewSection from '@/views/overview/OverviewSection.vue';
import ResultVersion from './components/ResultVersion.vue';
import SelectionAlert from './components/SelectionAlert.vue';
import { useResultVersion } from './composables/useResultVersion';
import { useSectionMenu } from './composables/useSectionMenu';
import { useSelectionProblems } from './composables/useSelectionProblems';

/** The sections built so far; the others show their heading only. */
const SECTION_VIEWS: Partial<Record<Section, Component>> = {
  overview: OverviewSection,
  grid: GridSection,
  ablation: AblationSection
};

const { version, error } = useResultVersion();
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
        <LoadError v-if="error" :error="error" />
        <SelectionAlert v-if="problems.length" :problems="problems" @reset="reset" />
        <section
          v-for="section in sections"
          :id="section"
          :key="section"
          class="scroll-mt-4 border-b border-default py-6"
          :data-test="`section-${section}`"
        >
          <h2 class="mb-4 text-lg font-semibold">{{ SECTION_LABELS[section] }}</h2>
          <component :is="SECTION_VIEWS[section]" v-if="SECTION_VIEWS[section]" />
        </section>
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>

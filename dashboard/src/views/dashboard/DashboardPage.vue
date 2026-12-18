<script setup lang="ts">
import { SECTION_LABELS } from '@/constants';
import ResultVersion from './components/ResultVersion.vue';
import { useResultVersion } from './composables/useResultVersion';
import { useSectionMenu } from './composables/useSectionMenu';
import { LOAD_ERROR_LABELS } from './constants';

const { version, error } = useResultVersion();
const { sections, items } = useSectionMenu();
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
        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="LOAD_ERROR_LABELS[error.source]"
          data-test="load-error"
        />
        <section
          v-for="section in sections"
          :id="section"
          :key="section"
          class="scroll-mt-4 border-b border-default py-6"
          :data-test="`section-${section}`"
        >
          <h2 class="text-lg font-semibold">{{ SECTION_LABELS[section] }}</h2>
        </section>
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>

<script setup lang="ts">
import { nextTick, onActivated, onDeactivated, ref } from 'vue';
import LoadError from '@/components/LoadError.vue';
import CaseDrawer from './components/CaseDrawer.vue';
import CaseFilters from './components/CaseFilters.vue';
import CaseRows from './components/CaseRows.vue';
import FilterNote from './components/FilterNote.vue';
import StatusButtons from './components/StatusButtons.vue';
import SubsetTable from './components/SubsetTable.vue';
import { useCameFrom } from './composables/useCameFrom';
import { useCaseList } from './composables/useCaseList';
import { FOCUS_ONLY, LIST_TEXT, SCORING_TEXT } from './constants';

const {
  error,
  list,
  preview,
  detailError,
  neighbours,
  versions,
  tags,
  retry,
  setComparison,
  setSeed,
  setFilter,
  setStatus,
  choose,
  close,
  clear,
  open
} = useCaseList();
const { origin, back } = useCameFrom();

/** The drawer belongs to this screen: it closes when the reader leaves and opens again on the way back. */
const active = ref(true);
onActivated(() => (active.value = true));
onDeactivated(() => (active.value = false));

/**
 * Closing the drawer gives the focus to the shown item's row where it is, without scrolling: its
 * button, or the row itself on a phone, where the button's column is hidden.
 */
const focusTargetOf = (button: HTMLElement | null) => {
  if (button?.offsetParent) {
    return button;
  }
  const row = button?.closest('tr');
  row?.setAttribute('tabindex', String(FOCUS_ONLY));
  return row;
};
const focusRowOf = (itemId: string) =>
  focusTargetOf(document.querySelector<HTMLElement>(`[data-test="case-detail-${itemId}"]`))?.focus({
    preventScroll: true
  });

function pick(id: string) {
  choose(id);
}

async function shut() {
  const shown = preview.value?.itemId;
  close();
  await nextTick();
  return shown && focusRowOf(shown);
}
</script>

<template>
  <div class="space-y-6" data-test="case-list">
    <UButton
      v-if="origin"
      variant="ghost"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2"
      data-test="case-list-back"
      @click="back(origin)"
      >{{ SCORING_TEXT.back }}</UButton
    >
    <div class="space-y-1">
      <h2 class="text-2xl font-bold sm:text-4xl">{{ LIST_TEXT.title }}</h2>
      <p class="text-muted">{{ LIST_TEXT.question }}</p>
      <p class="text-sm">{{ LIST_TEXT.howToRead }}</p>
    </div>
    <LoadError v-if="error" :error="error" />
    <template v-else-if="list">
      <CaseFilters
        :list="list"
        @comparison="setComparison"
        @seed="setSeed"
        @filter="(key, value) => setFilter(key, value)"
      />
      <StatusButtons :statuses="list.statuses" @status="setStatus" />
      <FilterNote v-if="list.filters.length" :filters="list.filters" :matching="list.rows.length" @clear="clear" />
      <SubsetTable v-if="list.subset" :subset="list.subset" />
      <CaseRows v-if="list.rows.length" :rows="list.rows" :names="list.names" @item="pick" />
      <UAlert
        v-else
        color="warning"
        variant="subtle"
        icon="i-lucide-search-x"
        :title="SCORING_TEXT.empty"
        data-test="case-none"
      />
      <CaseDrawer
        v-if="preview && active"
        :preview="preview"
        :error="detailError"
        :neighbours="neighbours"
        :versions="versions"
        :tags="tags"
        @close="shut"
        @item="choose"
        @open="open"
        @retry="retry"
      />
    </template>
  </div>
</template>

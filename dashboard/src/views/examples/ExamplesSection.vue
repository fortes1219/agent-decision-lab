<script setup lang="ts">
import { nextTick, onActivated, onDeactivated, ref } from 'vue';
import LoadError from '@/components/LoadError.vue';
import ActionTable from './components/ActionTable.vue';
import AgainstBar from './components/AgainstBar.vue';
import ExampleDrawer from './components/ExampleDrawer.vue';
import ExampleList from './components/ExampleList.vue';
import { EXAMPLES_TEXT } from './constants';
import { useAgainst } from './composables/useAgainst';
import { useExamples } from './composables/useExamples';

/**
 * The training examples (spec 4.10): the test item being compared when the reader came from one,
 * one item per decision, then every training item. The file is read only once this screen opens.
 */
const {
  error,
  retry,
  ready,
  library,
  table,
  categories,
  totals,
  category,
  search,
  setPage,
  setCategory,
  setSearch,
  open,
  pick,
  step,
  close
} = useExamples();
const { against, settled, back } = useAgainst();

/**
 * The drawer opens on a click in the list, never from the address alone: a link names an item to
 * mark in the list. It shows only while this screen does; closing it gives the focus to the shown
 * item's button.
 */
const active = ref(true);
onActivated(() => (active.value = true));
onDeactivated(() => (active.value = false));
const opened = ref<string>();
const openItem = (itemId: string) => {
  opened.value = itemId;
  pick(itemId);
};
const stepTo = (itemId: string) => {
  opened.value = itemId;
  step(itemId);
};
const shut = async (page: number, itemId: string) => {
  opened.value = undefined;
  await close(page);
  await nextTick();
  document.querySelector<HTMLElement>(`[data-item="${itemId}"] [data-test="example-detail"]`)?.focus();
};
</script>

<template>
  <div class="space-y-6">
    <AgainstBar v-if="against" :against="against" @back="back" />
    <div class="space-y-1">
      <h2 class="text-2xl font-bold sm:text-4xl">{{ EXAMPLES_TEXT.title }}</h2>
      <p class="text-muted">{{ EXAMPLES_TEXT.intro }}</p>
    </div>
    <div v-if="error" class="space-y-2">
      <p class="text-sm" data-test="examples-file">{{ EXAMPLES_TEXT.file }}</p>
      <LoadError :error="error" retryable @retry="retry" />
    </div>
    <template v-else-if="ready && settled">
      <ActionTable v-if="table && totals" :table="table" :totals="totals" @open="open" />
      <ExampleList
        v-if="library && categories"
        :library="library"
        :categories="categories"
        :category="category"
        :search="search"
        @page="setPage"
        @category="setCategory"
        @search="setSearch"
        @open="openItem"
      />
      <ExampleDrawer
        v-if="active && library?.detail && library.detail.itemId === opened"
        :detail="library.detail"
        :neighbours="library.neighbours"
        @item="stepTo"
        @close="shut(library.page, library.detail.itemId)"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import ActionTable from './components/ActionTable.vue';
import AgainstBar from './components/AgainstBar.vue';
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
  open
} = useExamples();
const { against, settled, back } = useAgainst();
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
      />
    </template>
  </div>
</template>

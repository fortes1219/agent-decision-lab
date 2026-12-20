<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import LoadError from '@/components/LoadError.vue';
import CaseFilters from './components/CaseFilters.vue';
import CasePreview from './components/CasePreview.vue';
import CaseRows from './components/CaseRows.vue';
import FilterNote from './components/FilterNote.vue';
import StatusButtons from './components/StatusButtons.vue';
import SubsetTable from './components/SubsetTable.vue';
import { useCaseList } from './composables/useCaseList';
import { CASE_LIST_LAYOUT, LIST_TEXT, SCORING_TEXT } from './constants';

const { error, list, preview, detailError, retry, setComparison, setSeed, setFilter, setStatus, choose, clear, open } =
  useCaseList();

const side = useTemplateRef<HTMLElement>('side');

/** On a phone the decisions sit under the list, so they are scrolled into view; beside it nothing moves. */
async function pick(id: string) {
  await choose(id);
  await nextTick();
  side.value?.scrollIntoView({ block: 'nearest' });
}
</script>

<template>
  <div class="space-y-6" data-test="case-list">
    <div class="space-y-1">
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
      <div :class="CASE_LIST_LAYOUT">
        <CaseRows v-if="list.rows.length" :rows="list.rows" @item="pick" />
        <UAlert
          v-else
          color="warning"
          variant="subtle"
          icon="i-lucide-search-x"
          :title="SCORING_TEXT.empty"
          data-test="case-none"
        />
        <div ref="side">
          <CasePreview v-if="preview" :preview="preview" :error="detailError" @open="open" @retry="retry" />
          <p v-else class="text-sm text-muted" data-test="case-pick">{{ LIST_TEXT.pick }}</p>
        </div>
      </div>
    </template>
  </div>
</template>

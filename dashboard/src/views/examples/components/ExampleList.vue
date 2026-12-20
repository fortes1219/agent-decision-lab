<script setup lang="ts">
import { nextTick, onActivated, onMounted, watch } from 'vue';
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import type { Action } from '@/service/schema/common';
import {
  CLICKABLE_ROW,
  EXAMPLES_TEXT,
  MARKED_ROW,
  MARKED_TAB_STOP,
  PAGE_SIZE,
  ROW_FRAME,
  TEACHING_LABELS
} from '../constants';
import type { categoriesOf, libraryOf } from '../composables/library';

/**
 * Every training item, ten to a page (spec 4.10, item 2): the action filter, the search, and each
 * item's id, prompt and every gold call. The row the address names is marked, scrolled into view
 * and given the focus (item 3), and opened in the drawer; a click on a row opens it.
 */
const props = defineProps<{
  library: ReturnType<typeof libraryOf>;
  categories: ReturnType<typeof categoriesOf>;
  category?: Action;
  search: string;
}>();
const emit = defineEmits<{
  page: [page: number];
  category: [category?: Action];
  search: [q: string];
  open: [itemId: string];
}>();

const rowId = (itemId: string) => `example-${itemId}`;

/** Brings the marked row into view once it is on the page; runs after the screen's own move to its top. */
async function reach() {
  await nextTick();
  const row = document.getElementById(rowId(props.library.marked ?? ''));
  row?.scrollIntoView({ block: 'center' });
  row?.focus({ preventScroll: true });
}
watch(() => props.library.marked, reach, { flush: 'post' });
onMounted(reach);
onActivated(reach);
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center gap-2" data-test="categories">
      <UButton
        v-for="choice in categories"
        :key="choice.action ?? 'all'"
        size="sm"
        :variant="choice.action === category ? 'solid' : 'soft'"
        :color="choice.action === category ? 'primary' : 'neutral'"
        :aria-pressed="choice.action === category"
        :data-test="`category-${choice.action ?? 'all'}`"
        @click="$emit('category', choice.action)"
        >{{ choice.action ? TEACHING_LABELS[choice.action] : EXAMPLES_TEXT.all }}
        <SourceValue :text="formatNum(choice.count.value, 'count')" :data-ref="choice.count.ref" format="count"
      /></UButton>
      <UInput
        :model-value="search"
        icon="i-lucide-search"
        :placeholder="EXAMPLES_TEXT.search"
        :aria-label="EXAMPLES_TEXT.search"
        class="w-full sm:ml-auto sm:w-64"
        data-test="search"
        @update:model-value="(value: string | number) => $emit('search', String(value))"
      />
    </div>
    <p class="text-sm text-muted" data-test="matching">{{ EXAMPLES_TEXT.matching(library.matching) }}</p>
    <UAlert
      v-if="library.notFound"
      color="warning"
      variant="subtle"
      icon="i-lucide-search-x"
      :title="EXAMPLES_TEXT.notFound(library.notFound)"
      data-test="example-not-found"
    />
    <ol
      v-if="library.rows.length"
      class="divide-y divide-default rounded-lg border border-default"
      data-test="examples"
    >
      <li
        v-for="row in library.rows"
        :id="rowId(row.itemId)"
        :key="row.itemId"
        :class="[ROW_FRAME, CLICKABLE_ROW, row.itemId === library.marked && MARKED_ROW]"
        :tabindex="row.itemId === library.marked ? MARKED_TAB_STOP : undefined"
        :aria-current="row.itemId === library.marked ? 'true' : undefined"
        :data-item="row.itemId"
        data-test="example-row"
        @click="emit('open', row.itemId)"
      >
        <span class="font-mono text-xs text-muted">{{ row.itemId }}</span>
        <div class="space-y-1">
          <p class="font-medium" data-test="example-prompt">{{ row.prompt }}</p>
          <ul class="flex flex-wrap gap-1.5 text-sm">
            <li
              v-for="(call, index) in row.calls"
              :key="index"
              class="rounded bg-elevated px-2 py-0.5"
              data-test="example-call"
            >
              {{ call }}
            </li>
          </ul>
        </div>
        <UButton
          size="sm"
          variant="ghost"
          trailing-icon="i-lucide-arrow-right"
          class="justify-self-start"
          data-test="example-detail"
          @click.stop="emit('open', row.itemId)"
          >{{ EXAMPLES_TEXT.detail }}</UButton
        >
      </li>
    </ol>
    <p v-else class="text-sm text-muted" data-test="examples-empty">{{ EXAMPLES_TEXT.empty }}</p>
    <UPagination
      v-if="library.matching > PAGE_SIZE"
      :page="library.page"
      :total="library.matching"
      :items-per-page="PAGE_SIZE"
      data-test="pages"
      @update:page="(page: number) => $emit('page', page)"
    />
  </div>
</template>

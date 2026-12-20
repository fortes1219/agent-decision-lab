<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import { computed } from 'vue';
import type { CaseList } from '../composables/caseList';
import { CLICKABLE_ROW, CURRENT_ROW_CLASS, LIST_TEXT, MARK_COLUMN, NARROW_HIDDEN } from '../constants';

/**
 * The items that pass the filters, regressed first (spec 4.7): the question, the gold actions, whether
 * each side got it right, the status and a way into the item. The whole row opens it too.
 */
type Row = CaseList['rows'][number];
const props = defineProps<{ rows: Row[]; names: string[] }>();
const emit = defineEmits<{ item: [id: string, row: HTMLElement] }>();

const markMeta = { class: { th: MARK_COLUMN, td: MARK_COLUMN } };
const narrowMeta = { class: { th: NARROW_HIDDEN, td: NARROW_HIDDEN } };
/** The two sides' headers follow the comparison chosen. */
const columns = computed((): TableColumn<Row>[] => [
  { id: 'question', header: LIST_TEXT.question_column },
  { id: 'gold', header: LIST_TEXT.gold_column, meta: narrowMeta },
  { id: 'baseline', header: props.names[0], meta: markMeta },
  { id: 'candidate', header: props.names[1], meta: markMeta },
  { id: 'result', header: LIST_TEXT.result_column },
  { id: 'action', header: LIST_TEXT.action_column, meta: narrowMeta }
]);

/** The table's slots give the row untyped; this reads it back. */
const rowOf = (row: { original: Row }) => row.original;
const meta = {
  class: { tr: (row: { original: Row }) => [CLICKABLE_ROW, row.original.current ? CURRENT_ROW_CLASS : ''].join(' ') }
};

/** The row's element, so closing the drawer can give the focus back to where the reader was. */
function open(event: Event, row: { original: Row }) {
  const target = event.target instanceof Element ? event.target.closest('tr') : null;
  emit('item', rowOf(row).id, target ?? document.body);
}
</script>

<template>
  <UTable
    :data="rows"
    :columns="columns"
    :meta="meta"
    :on-select="open"
    class="rounded-lg border border-default text-sm"
    data-test="case-rows"
  >
    <template #question-cell="{ row }">
      <span class="block min-w-0 space-y-0.5 whitespace-normal" :data-test="`case-row-${rowOf(row).id}`">
        <span class="block font-mono text-xs text-muted">{{ rowOf(row).id }}</span>
        <span class="block">{{ rowOf(row).summary }}</span>
      </span>
    </template>
    <template #gold-cell="{ row }">
      <span class="whitespace-normal">{{ rowOf(row).gold }}</span>
    </template>
    <template #baseline-cell="{ row }">
      <UIcon
        :name="rowOf(row).marks[0]?.icon ?? ''"
        :class="rowOf(row).marks[0]?.color"
        :aria-label="rowOf(row).marks[0]?.label"
        class="size-5"
      />
    </template>
    <template #candidate-cell="{ row }">
      <UIcon
        :name="rowOf(row).marks[1]?.icon ?? ''"
        :class="rowOf(row).marks[1]?.color"
        :aria-label="rowOf(row).marks[1]?.label"
        class="size-5"
      />
    </template>
    <template #result-cell="{ row }">
      <UBadge :color="rowOf(row).status.color" variant="subtle" size="sm" :icon="rowOf(row).status.icon">{{
        rowOf(row).status.label
      }}</UBadge>
    </template>
    <template #action-cell="{ row }">
      <UButton
        size="sm"
        variant="link"
        trailing-icon="i-lucide-arrow-right"
        class="p-0"
        :data-test="`case-detail-${rowOf(row).id}`"
        @click="open($event, row)"
        >{{ LIST_TEXT.detail }}</UButton
      >
    </template>
  </UTable>
</template>

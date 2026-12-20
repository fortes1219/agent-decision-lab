<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import SourceValue from '@/components/SourceValue.vue';
import { CALL_JOINER } from '@/constants';
import { formatNum } from '@/format';
import type { Action } from '@/service/schema/common';
import { EXAMPLES_TEXT, NARROW_HIDDEN, NUMBER_COLUMN } from '../constants';
import type { tableOf, totalsOf } from '../composables/library';

/**
 * One training item per decision (spec 4.10, item 1): what the model was taught, a real training
 * item, its gold calls and how many calls of that action the training set holds. A row opens its
 * item in the list, under its action. On a phone the gold calls go under the item, so all of it is
 * in view without scrolling the table.
 */
type Row = ReturnType<typeof tableOf>[number];
defineProps<{ table: Row[]; totals: ReturnType<typeof totalsOf> }>();
defineEmits<{ open: [example: string, category: Action] }>();

const columns: TableColumn<Row>[] = [
  { id: 'decision', header: EXAMPLES_TEXT.decision },
  { id: 'example', header: EXAMPLES_TEXT.example },
  { id: 'gold', header: EXAMPLES_TEXT.gold, meta: { class: { th: NARROW_HIDDEN, td: NARROW_HIDDEN } } },
  { id: 'count', header: EXAMPLES_TEXT.actions, meta: { class: { th: NUMBER_COLUMN, td: NUMBER_COLUMN } } }
];

/** The table's slots give the row untyped; this reads it back. */
const rowOf = (row: { original: Row }) => row.original;
const goldOf = (row: Row) => row.example?.calls.join(CALL_JOINER);
</script>

<template>
  <div class="space-y-2">
    <UTable :data="table" :columns="columns" class="rounded-lg border border-default text-sm" data-test="action-table">
      <template #decision-cell="{ row }">
        <span class="font-semibold whitespace-nowrap" :data-test="`action-row-${rowOf(row).action}`">{{
          rowOf(row).label
        }}</span>
      </template>
      <template #example-cell="{ row }">
        <div v-if="rowOf(row).example" class="space-y-1 whitespace-normal">
          <UButton
            variant="link"
            class="p-0 text-left"
            :data-test="`action-open-${rowOf(row).action}`"
            @click="$emit('open', rowOf(row).example?.itemId ?? '', rowOf(row).action)"
            >「{{ rowOf(row).example?.prompt }}」</UButton
          >
          <p class="text-muted sm:hidden">{{ goldOf(rowOf(row)) }}</p>
        </div>
      </template>
      <template #gold-cell="{ row }">
        <span class="whitespace-normal" :data-test="`action-gold-${rowOf(row).action}`">{{ goldOf(rowOf(row)) }}</span>
      </template>
      <template #count-cell="{ row }">
        <SourceValue
          :text="formatNum(rowOf(row).count.value, 'count')"
          :data-ref="rowOf(row).count.ref"
          format="count"
        />
      </template>
    </UTable>
    <p class="text-sm text-muted" data-test="totals">
      {{ EXAMPLES_TEXT.totalsCount
      }}<SourceValue :text="formatNum(totals.count.value, 'count')" :data-ref="totals.count.ref" format="count" />{{
        EXAMPLES_TEXT.totalsActions
      }}<SourceValue :text="formatNum(totals.actions.value, 'count')" :data-ref="totals.actions.ref" format="sum" />{{
        EXAMPLES_TEXT.totalsMulti
      }}<SourceValue :text="formatNum(totals.multi.value, 'count')" :data-ref="totals.multi.ref" format="count" />{{
        EXAMPLES_TEXT.totalsEnd
      }}
    </p>
  </div>
</template>

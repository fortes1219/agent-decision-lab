<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import { computed } from 'vue';
import type { DecisionSide } from '@/composables/decision';
import { SCORING_TEXT } from '../constants';
import type { ScoringRead } from '../composables/scoring';
import CheckCell from './CheckCell.vue';

/**
 * The scorer's checks row by row for both sides (spec 4.7): JSON syntax, schema, action, normalized
 * arguments, whole item. Under it, why some pairs leave the argument denominator, and each side's raw
 * output as plain text.
 */
const props = defineProps<{ read: ScoringRead; sides: DecisionSide[] }>();

type Row = ScoringRead['checks'][number];

const nameOf = (side?: DecisionSide) => (side ? `${side.id} ${side.model}` : '');

const columns = computed<TableColumn<Row>[]>(() => [
  { id: 'label', header: SCORING_TEXT.check },
  { id: 'baseline', header: nameOf(props.sides[0]) },
  { id: 'candidate', header: nameOf(props.sides[1]) }
]);

/** The table's slots give the row untyped; this reads it back as a check row. */
const rowOf = (row: { original: Row }) => row.original;
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm text-muted">{{ SCORING_TEXT.steps }}</p>
    <UTable :data="read.checks" :columns="columns" class="text-sm" data-test="check-table">
      <template #label-cell="{ row }">
        <span class="font-medium whitespace-normal" :data-test="`check-${rowOf(row).id}`">{{ rowOf(row).label }}</span>
      </template>
      <template #baseline-cell="{ row }">
        <CheckCell :cell="rowOf(row).baseline" :data-test="`check-${rowOf(row).id}-baseline`" />
      </template>
      <template #candidate-cell="{ row }">
        <CheckCell :cell="rowOf(row).candidate" :data-test="`check-${rowOf(row).id}-candidate`" />
      </template>
    </UTable>
    <p v-for="line in read.mismatches" :key="line" class="text-sm text-muted" data-test="mismatch-note">{{ line }}</p>
    <div class="grid gap-3 md:grid-cols-2">
      <UCollapsible v-for="side in sides" :key="side.id">
        <UButton
          variant="link"
          color="neutral"
          size="xs"
          class="p-0"
          trailing-icon="i-lucide-chevron-down"
          :data-test="`raw-json-toggle-${side.id}`"
          >{{ SCORING_TEXT.rawJson(side.id) }}</UButton
        >
        <template #content>
          <pre
            class="mt-1 max-h-60 overflow-auto rounded bg-elevated p-2 font-mono text-xs whitespace-pre-wrap break-all"
            :data-test="`raw-json-${side.id}`"
            >{{ side.detail?.output }}</pre>
        </template>
      </UCollapsible>
    </div>
  </div>
</template>

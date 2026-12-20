<script setup lang="ts">
import type { MatrixColumn, MatrixRow } from '@/service/schema/common';
import SourceValue from '@/components/SourceValue.vue';
import { CONFUSION_TEXT, MATRIX_GRID } from '../constants';
import type { MatrixView } from '../composables/matrix';

/**
 * One run's decision matrix (spec 4.3): gold actions down, predicted actions across, each cell a
 * button that lists its items; the diagonal and the picked cell stand out by more than colour.
 */
defineProps<{ matrix: MatrixView; pickable: boolean }>();
const emit = defineEmits<{ pick: [row: MatrixRow, column: MatrixColumn, from: HTMLElement] }>();

/** The cell that opened the cases takes the focus back on return. */
const onPick = (row: MatrixRow, column: MatrixColumn, event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('pick', row, column, event.currentTarget);
</script>

<template>
  <div class="space-y-3" data-test="matrix" :data-run="matrix.run">
    <div>
      <p class="font-semibold" data-test="matrix-title">
        {{ matrix.name.title }}
        <span v-if="matrix.name.seed" class="ml-1 font-mono text-sm text-muted">{{ matrix.name.seed }}</span>
      </p>
      <p class="text-xs text-muted" data-test="matrix-condition">{{ matrix.name.condition }}</p>
    </div>
    <div :class="MATRIX_GRID">
      <span class="self-end text-xs text-muted">{{ CONFUSION_TEXT.corner }}</span>
      <span
        v-for="column in matrix.columns"
        :key="column.column"
        class="self-end text-center text-xs font-medium text-muted"
        >{{ column.label }}</span
      >
      <template v-for="row in matrix.rows" :key="row.row">
        <span class="self-center text-xs font-medium">{{ row.label }}</span>
        <template v-for="cell in row.cells" :key="cell.column">
          <UButton
            v-if="cell.view"
            :variant="cell.view.look.variant"
            :color="cell.view.look.color"
            block
            class="tabular-nums"
            :class="{ 'font-bold underline': cell.view.picked }"
            :disabled="!pickable || cell.view.empty"
            :aria-pressed="cell.view.picked"
            :aria-label="cell.view.label"
            :title="cell.view.label"
            :data-ref="cell.view.ref"
            data-format="count"
            :data-test="`cell-${row.row}-${cell.column}`"
            @click="onPick(row.row, cell.column, $event)"
            >{{ cell.view.text }}</UButton
          >
          <span v-else class="self-center text-center text-muted">{{ CONFUSION_TEXT.empty }}</span>
        </template>
      </template>
    </div>

    <p class="text-sm text-muted" data-test="matrix-mismatches">
      {{ CONFUSION_TEXT.mismatches }}
      <SourceValue :text="matrix.mismatches.text" :data-ref="matrix.mismatches.ref" format="sum" />
      {{ CONFUSION_TEXT.times }}
    </p>
    <p v-if="matrix.picked" class="text-sm" data-test="matrix-picked">
      <span class="font-medium">{{ matrix.picked.title }}</span> · {{ matrix.picked.summary }}
    </p>
  </div>
</template>

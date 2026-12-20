<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import MatrixTable from './components/MatrixTable.vue';
import { useConfusion, type Side } from './composables/useConfusion';
import { CONFUSION_TEXT, MATRICES_LAYOUT, RUN_MENUS_LAYOUT } from './constants';

const { error, sides, pickable, setRun, pick } = useConfusion();

const SIDES: { id: Side; label: string }[] = [
  { id: 'left', label: CONFUSION_TEXT.left },
  { id: 'right', label: CONFUSION_TEXT.right }
];

const onRun = (side: Side, value: unknown) => (typeof value === 'string' ? setRun(side, value) : undefined);
</script>

<template>
  <div class="space-y-6" data-test="confusion">
    <div class="space-y-1">
      <p class="text-muted">{{ CONFUSION_TEXT.question }}</p>
      <p class="text-sm">{{ CONFUSION_TEXT.howToRead }}</p>
    </div>
    <LoadError v-if="error" :error="error" />
    <template v-else-if="sides">
      <div :class="RUN_MENUS_LAYOUT">
        <label v-for="side in SIDES" :key="side.id" class="flex items-center gap-2 text-sm">
          <span class="shrink-0 text-muted">{{ side.label }}</span>
          <USelect
            :model-value="sides[side.id]"
            :items="sides.options"
            class="min-w-0 flex-1"
            :data-test="`run-select-${side.id}`"
            @update:model-value="value => onRun(side.id, value)"
          />
        </label>
      </div>
      <div :class="MATRICES_LAYOUT">
        <MatrixTable
          v-for="(view, place) in sides.views"
          :key="place"
          :matrix="view"
          :pickable="pickable"
          @pick="(row, column, from) => pick(view.run, row, column, from)"
        />
      </div>
      <ul class="space-y-1 text-xs text-muted" data-test="matrix-notes">
        <li v-for="note in CONFUSION_TEXT.notes" :key="note">{{ note }}</li>
      </ul>
    </template>
  </div>
</template>

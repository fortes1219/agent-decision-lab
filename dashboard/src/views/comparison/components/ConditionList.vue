<script setup lang="ts">
import { computed } from 'vue';
import SourceValue from '@/components/SourceValue.vue';
import { MISSING_LABELS } from '@/format/constants';
import type { Scalar } from '@/service/schema/common';
import { GRID_TEXT } from '../constants';
import type { GridCondition } from '../composables/useGrid';

/** The settings every run of the grid shares, then the ones its design changes, per cell, each by its plain name. */
const props = defineProps<{ conditions: GridCondition[]; promptFile?: string }>();

/** A shared setting has one value; the first run's stands for all. */
const shared = computed(() =>
  props.conditions
    .filter(condition => condition.shared)
    .flatMap(condition =>
      condition.values
        .flatMap(value => value.runs)
        .slice(0, 1)
        .map(run => ({ field: condition.field, label: condition.label, run }))
    )
);
const changed = computed(() => props.conditions.filter(condition => !condition.shared));
const text = (value: Scalar | undefined) => (value === undefined ? MISSING_LABELS.not_recorded : String(value));
</script>

<template>
  <!--
    Setting names and values are long unbroken tokens: they wrap anywhere, and on a narrow screen
    each value goes under its name, so the page does not scroll sideways.
  -->
  <div class="grid gap-4 text-xs wrap-anywhere md:grid-cols-2">
    <div data-test="conditions-shared">
      <p class="mb-1 font-medium">{{ GRID_TEXT.shared }}</p>
      <dl class="grid gap-x-3 gap-y-0.5 sm:grid-cols-[auto_1fr]">
        <template v-if="promptFile">
          <dt class="text-muted">{{ GRID_TEXT.prompt }}</dt>
          <dd class="font-mono">{{ promptFile }}</dd>
        </template>
        <template v-for="{ field, label, run } in shared" :key="field">
          <dt class="text-muted">{{ label }}</dt>
          <dd><SourceValue :text="text(run.value)" :data-ref="run.ref" format="scalar" /></dd>
        </template>
      </dl>
    </div>
    <div data-test="conditions-changed">
      <p class="mb-1 font-medium">{{ GRID_TEXT.changed }}</p>
      <dl class="grid gap-x-3 gap-y-0.5 sm:grid-cols-[auto_1fr]">
        <template v-for="condition in changed" :key="condition.field">
          <dt class="text-muted">{{ condition.label }}</dt>
          <dd class="space-y-0.5">
            <div v-for="value in condition.values" :key="value.cell">
              <span class="text-muted">{{ value.cell }}</span>
              <template v-for="run in value.runs" :key="run.run">
                ·
                <SourceValue :text="text(run.value)" :data-ref="run.ref" format="scalar" />
              </template>
            </div>
          </dd>
        </template>
      </dl>
    </div>
  </div>
</template>

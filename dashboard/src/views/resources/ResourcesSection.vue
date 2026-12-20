<script setup lang="ts">
import { computed } from 'vue';
import LoadError from '@/components/LoadError.vue';
import SourceValue from '@/components/SourceValue.vue';
import { useResourcesQuery } from '@/queries/use-resources-query';
import { resourcesOf } from './composables/resources';
import { BATCH_GRID, FILE_COLUMN, ON_WIDE, RESOURCES_TEXT, SPEED_GRID } from './constants';

const resources = useResourcesQuery();
const view = computed(() => resources.data.value && resourcesOf(resources.data.value));
</script>

<template>
  <div class="space-y-6" data-test="resources">
    <p class="text-muted">{{ RESOURCES_TEXT.question }}</p>
    <LoadError v-if="resources.error.value" :error="resources.error.value" />
    <template v-else-if="view">
      <div class="space-y-2">
        <p class="font-semibold">{{ RESOURCES_TEXT.training }}</p>
        <ul class="space-y-1 text-sm">
          <li v-for="entry in view.training" :key="entry.run">
            <span class="font-mono">{{ entry.run }}</span> · {{ entry.gpu }} · {{ RESOURCES_TEXT.vram }}
            <SourceValue :text="entry.text" :data-ref="entry.ref" format="mib" :source="entry.source" />
          </li>
        </ul>
        <p class="text-xs text-muted">{{ RESOURCES_TEXT.vramNote }}</p>
      </div>
      <div class="space-y-2">
        <p class="font-semibold">{{ RESOURCES_TEXT.speed }}</p>
        <p class="text-sm text-muted">{{ view.setting }}</p>
        <div :class="SPEED_GRID" data-test="speed-table">
          <span />
          <span v-for="model in view.models" :key="model" class="font-mono text-xs font-medium">{{ model }}</span>
          <template v-for="row in view.speed" :key="row.field">
            <span class="text-muted">{{ row.label }}</span>
            <span v-for="(cell, place) in row.cells" :key="place" class="tabular-nums">
              <SourceValue :text="cell.text" :data-ref="cell.ref" :format="cell.format" :source="cell.source" />
              {{ row.unit }}
            </span>
          </template>
        </div>
        <p class="text-xs text-muted">{{ view.first }}</p>
      </div>
      <div class="space-y-2">
        <p class="font-semibold">{{ RESOURCES_TEXT.batch }}</p>
        <div>
          <div :class="BATCH_GRID" data-test="batch-table">
            <span
              v-for="(label, place) in RESOURCES_TEXT.batchColumns"
              :key="label"
              class="text-xs text-muted"
              :class="{ [ON_WIDE]: place === FILE_COLUMN }"
              >{{ label }}</span
            >
            <template v-for="entry in view.batch" :key="entry.run">
              <span class="font-mono">{{ entry.run }}</span>
              <span class="hidden font-mono text-xs sm:inline">{{ entry.file }}</span>
              <SourceValue :text="entry.size.text" :data-ref="entry.size.ref" format="mib" />
              <span>{{ entry.threads }}</span>
              <span class="tabular-nums">
                <SourceValue :text="entry.exact.text" :data-ref="entry.exact.ref" format="count" />{{ RESOURCES_TEXT.of
                }}<SourceValue :text="entry.count.text" :data-ref="entry.count.ref" format="count" />
              </span>
              <SourceValue
                :text="entry.seconds.text"
                :data-ref="entry.seconds.ref"
                format="seconds"
                :source="entry.source"
              />
            </template>
          </div>
        </div>
      </div>
      <ul class="space-y-1 text-xs text-muted">
        <li v-for="note in RESOURCES_TEXT.notes" :key="note">{{ note }}</li>
      </ul>
    </template>
  </div>
</template>

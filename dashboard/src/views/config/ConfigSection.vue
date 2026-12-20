<script setup lang="ts">
import { computed, ref } from 'vue';
import LoadError from '@/components/LoadError.vue';
import SourceValue from '@/components/SourceValue.vue';
import { useRunsQuery } from '@/queries/use-runs-query';
import { dataOf, fieldsOf, reproduceOf } from './composables/config';
import { CONFIG_TEXT, COPIED_MS, DATA_LAYOUT, FIELD_GRIDS, NO_RUN } from './constants';

const runs = useRunsQuery();

/** The runs chosen stay on this section; none until the reader picks one. */
const firstId = ref<string>();
const secondId = ref<string>(NO_RUN);
const copied = ref<string>();

const runItems = computed(() => (runs.data.value?.runs ?? []).map(run => ({ label: run.run, value: run.run })));
const secondItems = computed(() => [{ label: CONFIG_TEXT.none, value: NO_RUN }, ...runItems.value]);
const data = computed(() => runs.data.value && dataOf(runs.data.value));
const reproduce = computed(() => (runs.data.value ? reproduceOf(runs.data.value) : []));
const fields = computed(() => {
  const all = runs.data.value?.runs ?? [];
  const first = all.find(run => run.run === firstId.value);
  return (
    first &&
    fieldsOf(
      first,
      all.find(run => run.run === secondId.value)
    )
  );
});

const onFirst = (value: unknown) => (firstId.value = typeof value === 'string' ? value : undefined);
const onSecond = (value: unknown) => (secondId.value = typeof value === 'string' ? value : NO_RUN);

async function copy(title: string, text: string) {
  await navigator.clipboard.writeText(text);
  copied.value = title;
  setTimeout(() => (copied.value = undefined), COPIED_MS);
}
</script>

<template>
  <div class="space-y-6" data-test="config">
    <p class="text-muted">{{ CONFIG_TEXT.question }}</p>
    <LoadError v-if="runs.error.value" :error="runs.error.value" />
    <template v-else-if="data">
      <div class="space-y-2">
        <p class="font-semibold">{{ CONFIG_TEXT.data }}</p>
        <div :class="DATA_LAYOUT">
          <div v-for="entry in data" :key="entry.split" class="space-y-1 rounded-lg border border-default p-3 text-sm">
            <p class="font-medium">
              {{ entry.label }} · <SourceValue :text="entry.count.text" :data-ref="entry.count.ref" format="count" />
              {{ CONFIG_TEXT.count }}
            </p>
            <p v-for="[name, value] in entry.lines" :key="name">
              <span class="text-muted">{{ name }}：</span>{{ value }}
            </p>
            <p class="font-mono text-xs break-all text-muted">{{ entry.sha256 }}</p>
          </div>
        </div>
      </div>
      <div class="space-y-3">
        <p class="font-semibold">{{ CONFIG_TEXT.runs }}</p>
        <p class="text-sm text-muted">{{ CONFIG_TEXT.runsNote }}</p>
        <div class="flex flex-wrap gap-3">
          <USelect
            :model-value="firstId"
            :items="runItems"
            :placeholder="CONFIG_TEXT.pick"
            :aria-label="CONFIG_TEXT.first"
            class="w-56"
            data-test="config-first"
            @update:model-value="onFirst"
          />
          <USelect
            :model-value="secondId"
            :items="secondItems"
            :aria-label="CONFIG_TEXT.second"
            class="w-56"
            data-test="config-second"
            @update:model-value="onSecond"
          />
        </div>
        <template v-if="fields">
          <p v-if="!fields.rows.length" class="text-sm" data-test="config-same">{{ CONFIG_TEXT.same }}</p>
          <div v-else :class="secondId === NO_RUN ? FIELD_GRIDS.one : FIELD_GRIDS.two" data-test="config-fields">
            <template v-for="row in fields.rows" :key="row.name">
              <span class="font-mono text-xs break-all text-muted">{{ row.name }}</span>
              <span v-for="(value, place) in row.values" :key="place" class="font-mono text-xs break-all">{{
                value
              }}</span>
            </template>
          </div>
          <p v-for="entry in fields.notRecorded" :key="entry.run" class="text-xs text-muted">
            {{ entry.run }} {{ CONFIG_TEXT.notRecorded }}：{{ entry.fields.join('、') }}
          </p>
        </template>
      </div>
      <div class="space-y-3">
        <p class="font-semibold">{{ CONFIG_TEXT.reproduce }}</p>
        <div v-for="entry in reproduce" :key="entry.title" class="space-y-2 rounded-lg border border-default p-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-medium">{{ entry.title }}</p>
            <UButton
              size="xs"
              variant="soft"
              :icon="copied === entry.title ? 'i-lucide-check' : 'i-lucide-copy'"
              :data-test="`copy-${entry.title}`"
              @click="copy(entry.title, entry.text)"
              >{{ copied === entry.title ? CONFIG_TEXT.copied : CONFIG_TEXT.copy }}</UButton
            >
          </div>
          <p class="text-sm text-muted">{{ entry.needs }}</p>
          <p class="font-mono text-xs whitespace-pre-wrap break-all">{{ entry.text }}</p>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import LoadError from '@/components/LoadError.vue';
import SourceValue from '@/components/SourceValue.vue';
import { useTrainingQuery } from '@/queries/use-training-query';
import CurveChart from './components/CurveChart.vue';
import { curvesOf } from './composables/training';
import { CHARTS_LAYOUT, MAIN_CHART_HEIGHT, RUN_GRID, SMALL_CHART_HEIGHT, TRAINING_TEXT } from './constants';

const training = useTrainingQuery();

/** The tab and the seeds in view stay on this section; the first tab and every seed until chosen. */
const tabId = ref<string>();
const hidden = ref<number[]>([]);

const tab = computed(() => {
  const tabs = training.data.value?.tabs ?? [];
  return tabs.find(candidate => candidate.id === tabId.value) ?? tabs[0];
});
const tabs = computed(() => (training.data.value?.tabs ?? []).map(entry => ({ label: entry.label, value: entry.id })));
const seeds = computed(() => (tab.value?.runs ?? []).map(run => run.seed));
const curves = computed(() =>
  tab.value
    ? curvesOf(
        tab.value,
        seeds.value.filter(seed => !hidden.value.includes(seed))
      )
    : undefined
);

const toggle = (seed: number, shown: boolean | 'indeterminate') => {
  hidden.value = shown === true ? hidden.value.filter(other => other !== seed) : [...hidden.value, seed];
};
const onTab = (value: string | number) => {
  tabId.value = String(value);
  hidden.value = [];
};
</script>

<template>
  <div class="space-y-6" data-test="training">
    <div class="space-y-1">
      <p class="text-muted">{{ TRAINING_TEXT.question }}</p>
      <p class="text-sm">{{ TRAINING_TEXT.howToRead }}</p>
    </div>
    <LoadError v-if="training.error.value" :error="training.error.value" />
    <template v-else-if="tab && curves">
      <div class="flex flex-wrap items-center gap-4">
        <UTabs
          :model-value="tab.id"
          :items="tabs"
          :content="false"
          size="sm"
          class="w-fit"
          data-test="training-tabs"
          @update:model-value="onTab"
        />
        <span class="text-sm text-muted">{{ TRAINING_TEXT.seeds }}</span>
        <UCheckbox
          v-for="seed in seeds"
          :key="seed"
          :model-value="!hidden.includes(seed)"
          :label="`${TRAINING_TEXT.seed} ${seed}`"
          :data-test="`training-seed-${seed}`"
          @update:model-value="shown => toggle(seed, shown)"
        />
      </div>
      <div :class="CHARTS_LAYOUT">
        <CurveChart
          :title="TRAINING_TEXT.loss"
          :solid="curves.loss"
          :dashed="curves.evalLoss"
          :points="curves.best"
          :colors="curves.colors"
          :height="MAIN_CHART_HEIGHT"
        />
        <div class="space-y-4">
          <CurveChart
            :title="TRAINING_TEXT.gradNorm"
            :solid="curves.gradNorm"
            :colors="curves.colors"
            :height="SMALL_CHART_HEIGHT"
          />
          <CurveChart
            :title="TRAINING_TEXT.learningRate"
            :solid="curves.learningRate"
            :colors="curves.colors"
            :height="SMALL_CHART_HEIGHT"
          />
        </div>
      </div>
      <p class="text-xs text-muted">{{ TRAINING_TEXT.caution }}</p>
      <div class="grid gap-4 md:grid-cols-3">
        <div v-for="row in curves.rows" :key="row.run" class="space-y-2 rounded-lg border border-default p-3">
          <p class="font-mono text-sm font-semibold">{{ row.run }}</p>
          <dl :class="RUN_GRID">
            <dt class="text-muted">{{ TRAINING_TEXT.bestLoss }}</dt>
            <dd class="tabular-nums">
              <SourceValue :text="row.bestLoss.text" :data-ref="row.bestLoss.ref" format="scalar" />
            </dd>
            <dt class="text-muted">{{ TRAINING_TEXT.peak }}</dt>
            <dd class="tabular-nums">{{ row.peak }}</dd>
            <template v-for="count in row.counts" :key="count.label">
              <dt class="text-muted">{{ count.name }}</dt>
              <dd><SourceValue :text="count.text" :data-ref="count.ref" format="count" /></dd>
            </template>
          </dl>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import { METRIC_LABELS } from '@/constants';
import AblationDetails from './components/AblationDetails.vue';
import DiffPanel from './components/DiffPanel.vue';
import { useAblation } from './composables/useAblation';
import { ABLATION_TEXT } from './constants';

const { error, ablation, openable, open } = useAblation();
</script>

<template>
  <div class="space-y-6">
    <p class="text-muted">{{ ABLATION_TEXT.question }}</p>
    <LoadError v-if="error" :error="error" />
    <template v-else-if="ablation">
      <p class="text-sm" data-test="ablation-metric">
        {{ METRIC_LABELS[ablation.metric].name }}
        <span class="ml-1 font-mono text-muted">{{ ablation.metric }}</span>
        <UBadge variant="subtle" color="neutral" class="ml-2">{{ ablation.directionLabel }}</UBadge>
      </p>
      <DiffPanel :rows="ablation.rows" :selected="ablation.selected" :openable="openable" show-split @open="open" />
      <AblationDetails :details="ablation.details" :openable="openable" @open="open" />
      <p v-if="ablation.notRun.length" class="text-xs text-muted" data-test="not-run">
        {{ ABLATION_TEXT.notRun }}：{{ ablation.notRun.join('、') }}
      </p>
    </template>
  </div>
</template>

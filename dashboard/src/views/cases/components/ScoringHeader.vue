<script setup lang="ts">
import { SPLIT_LABELS } from '@/constants';
import { SCORING_TEXT } from '../constants';
import type { Scoring } from '../composables/scoring';

/** The item, its dataset, the comparison and the item's status at this seed, with the seed and item menus. */
defineProps<{ scoring: Scoring }>();
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center gap-3">
      <h3 class="text-2xl font-bold" data-test="scoring-title">
        {{ SCORING_TEXT.title }}
        <span class="ml-1 font-mono text-lg font-semibold text-muted" data-test="scoring-item">{{
          scoring.itemId
        }}</span>
      </h3>
      <UBadge
        :color="scoring.status.color"
        variant="subtle"
        :icon="scoring.status.icon"
        size="lg"
        data-test="scoring-status"
        >{{ scoring.status.label }}</UBadge
      >
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-muted" data-test="scoring-meta">
        {{ SCORING_TEXT.split }} {{ SPLIT_LABELS[scoring.split] }} · {{ SCORING_TEXT.comparison }}
        <template v-for="(side, index) in scoring.sides" :key="side.id">
          <span v-if="index" class="mx-1">{{ SCORING_TEXT.versus }}</span>
          <span class="font-medium text-default">{{ side.id }} {{ side.model }}</span>
        </template>
      </p>
      <slot name="controls" />
    </div>
  </div>
</template>

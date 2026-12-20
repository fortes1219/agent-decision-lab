<script setup lang="ts">
import { ANSWER_TEXT } from '../constants';
import type { versionDecisionsOf } from '../composables/answers';

/** Each version's decision side by side, shown when the versions answered this item differently (spec 4.7). */
defineProps<{ decisions: NonNullable<ReturnType<typeof versionDecisionsOf>>; name: string }>();
</script>

<template>
  <div class="space-y-2" data-test="version-decisions">
    <p class="font-semibold">{{ ANSWER_TEXT.differ(name) }}</p>
    <div class="grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
      <div
        v-for="decision in decisions"
        :key="decision.seed"
        class="rounded-lg border border-default p-3 text-sm"
        :data-test="`version-decision-${decision.seed}`"
      >
        <p class="font-medium">{{ decision.name }} · {{ decision.verdict.score }}</p>
        <p>{{ decision.view.failure?.sentence ?? decision.view.sentence }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import FindingBlock from './components/FindingBlock.vue';
import FindingText from './components/FindingText.vue';
import { useOverview } from './composables/useOverview';
import { RESEARCH_QUESTION } from './constants';

const { error, headline, risks, findings, limitations, canOpen, open } = useOverview();
</script>

<template>
  <div class="space-y-6">
    <p class="text-muted" data-test="research-question">{{ RESEARCH_QUESTION }}</p>
    <LoadError v-if="error" :error="error" />
    <template v-else>
      <UCard v-if="headline">
        <div class="space-y-6">
          <FindingBlock :finding="headline" :openable="canOpen(headline)" headline @open="open" />
          <FindingBlock v-for="risk in risks" :key="risk.id" :finding="risk" :openable="canOpen(risk)" @open="open" />
        </div>
      </UCard>
      <div class="divide-y divide-default">
        <FindingBlock
          v-for="finding in findings"
          :key="finding.id"
          :finding="finding"
          :openable="canOpen(finding)"
          class="py-4"
          @open="open"
        />
      </div>
      <ul class="list-inside list-disc space-y-1 text-sm text-muted" data-test="limitations">
        <li v-for="limitation in limitations" :key="limitation.id">
          <FindingText :segments="limitation.title" />
        </li>
      </ul>
    </template>
  </div>
</template>

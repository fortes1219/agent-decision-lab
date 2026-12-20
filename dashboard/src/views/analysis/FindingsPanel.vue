<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import FindingBlock from './components/FindingBlock.vue';
import FindingText from './components/FindingText.vue';
import OtherExperimentNote from './components/OtherExperimentNote.vue';
import { FINDINGS_TEXT } from './constants';
import { useFindings } from './composables/useFindings';

/**
 * The analysis screen's lead (spec 4.1, last paragraph): the risks, the other findings and the
 * limitations, before the charts that hold their evidence.
 */
const { error, risks, findings, limitations, canOpen, open } = useFindings();
</script>

<template>
  <section class="space-y-4" data-test="findings">
    <h2 class="text-xl font-semibold">{{ FINDINGS_TEXT.title }}</h2>
    <LoadError v-if="error" :error="error" />
    <template v-else>
      <div v-for="risk in risks" :key="risk.finding.id" class="space-y-2 rounded-lg border border-default p-4">
        <OtherExperimentNote v-if="risk.other" :other="risk.other" />
        <FindingBlock :finding="risk.finding" :openable="canOpen(risk.finding)" @open="open" />
      </div>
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
        <li v-for="limitation in limitations" :key="limitation.id" :data-test="`limitation-${limitation.id}`">
          <FindingText :segments="limitation.title" />
        </li>
      </ul>
    </template>
  </section>
</template>

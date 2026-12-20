<script setup lang="ts">
import type { Finding } from '@/service/api/data';
import { EVIDENCE_LABEL } from '../constants';
import FindingText from './FindingText.vue';

/** One finding as a paragraph: its title, its body and, when its section is on the page, a way to its evidence. */
defineProps<{ finding: Finding; openable: boolean; headline?: boolean }>();
defineEmits<{ open: [finding: Finding] }>();
</script>

<template>
  <div class="space-y-2" :data-test="`finding-${finding.id}`">
    <p :class="headline ? 'text-xl font-semibold' : 'font-semibold'">
      <FindingText :segments="finding.title" />
    </p>
    <p v-if="finding.body.length" class="text-sm text-muted">
      <FindingText :segments="finding.body" />
    </p>
    <UButton
      v-if="openable"
      size="xs"
      variant="soft"
      trailing-icon="i-lucide-arrow-down-right"
      :data-test="`evidence-${finding.id}`"
      @click="$emit('open', finding)"
      >{{ EVIDENCE_LABEL }}</UButton
    >
  </div>
</template>

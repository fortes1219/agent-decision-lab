<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { SPLIT_LABELS } from '@/constants';
import { formatCount } from '@/format';
import { FINDINGS_TEXT, OTHER_EXPERIMENT_TEXT } from '../constants';
import type { OtherExperiment } from '../composables/useFindings';

/** Marks a risk as measured in another experiment, so it is not read as the main comparison's regression. */
defineProps<{ other: OtherExperiment }>();
</script>

<template>
  <p class="text-xs text-muted" data-test="other-experiment">
    <UBadge color="neutral" variant="outline" size="sm" class="mr-1">{{ FINDINGS_TEXT.otherExperiment }}</UBadge>
    {{ SPLIT_LABELS[other.split] }}
    <SourceValue :text="formatCount(other.count.value)" :data-ref="other.count.ref" format="count" />
    {{ OTHER_EXPERIMENT_TEXT.count }}
    <template v-if="other.subset">
      <SourceValue :text="formatCount(other.subset.value)" :data-ref="other.subset.ref" format="count" />
      {{ OTHER_EXPERIMENT_TEXT.subset }}
    </template>
    {{ OTHER_EXPERIMENT_TEXT.notMain(other.main) }}
  </p>
</template>

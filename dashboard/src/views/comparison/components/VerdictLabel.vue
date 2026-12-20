<script setup lang="ts">
import { VERDICT_LABELS } from '@/constants';
import type { Verdict } from '@/service/schema/common';
import { VERDICT_CLASSES, VERDICT_ICONS } from '../constants';

/** How an interval reads, with its direction sign and colour. */
defineProps<{ verdict: Verdict }>();
</script>

<template>
  <span class="inline-flex items-center gap-1" :class="VERDICT_CLASSES[verdict]">
    <UIcon :name="VERDICT_ICONS[verdict]" />
    {{ VERDICT_LABELS[verdict] }}
  </span>
</template>

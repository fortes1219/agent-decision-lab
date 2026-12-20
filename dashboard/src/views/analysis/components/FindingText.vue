<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatRef } from '@/format';
import type { Segment } from '@/service/api/data';

/** A finding's text: written words, and each referenced value with its source. */
defineProps<{ segments: Segment[] }>();
</script>

<template>
  <template v-for="(segment, index) in segments" :key="index">
    <template v-if="'text' in segment">{{ segment.text }}</template>
    <SourceValue v-else :text="formatRef(segment)" :data-ref="segment.ref" :format="segment.format" />
  </template>
</template>

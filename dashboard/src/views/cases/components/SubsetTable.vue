<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import type { SubsetView } from '../composables/caseList';
import { LIST_TEXT, SUBSET_GRID } from '../constants';

/** A subset's two columns (spec 4.7): per seed, how often each side asked back and got the item exactly right. */
defineProps<{ subset: SubsetView }>();
</script>

<template>
  <div class="space-y-2" data-test="subset-table">
    <p class="text-sm font-medium">{{ LIST_TEXT.subsetTitle(subset.id, subset.total) }}</p>
    <div :class="SUBSET_GRID">
      <span />
      <span v-for="name in subset.names" :key="name" class="font-medium" data-test="subset-column">{{ name }}</span>
      <template v-for="row in subset.seeds" :key="row.seed">
        <span class="font-mono text-muted">{{ row.seed }}</span>
        <span v-for="(side, place) in row.sides" :key="place" class="tabular-nums">
          {{ LIST_TEXT.asked }} <SourceValue :text="side.asked.text" :data-ref="side.asked.ref" format="count" />{{
            LIST_TEXT.of
          }}{{ subset.total }} · {{ LIST_TEXT.exact }}
          <SourceValue :text="side.exact.text" :data-ref="side.exact.ref" format="count" />{{ LIST_TEXT.of
          }}{{ subset.total }}
        </span>
      </template>
    </div>
  </div>
</template>

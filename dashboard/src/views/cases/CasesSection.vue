<script setup lang="ts">
import ItemSwitcher from '@/components/ItemSwitcher.vue';
import LoadError from '@/components/LoadError.vue';
import { LABELLED_NOTE, SPLIT_LABELS } from '@/constants';
import CheckTable from './components/CheckTable.vue';
import FilterNote from './components/FilterNote.vue';
import PointRule from './components/PointRule.vue';
import ScoringHeader from './components/ScoringHeader.vue';
import ScoringQuestion from './components/ScoringQuestion.vue';
import SeedResults from './components/SeedResults.vue';
import { SCORING_TEXT } from './constants';
import { useCaseScoring } from './composables/useCaseScoring';

const {
  error,
  scoring,
  detailError,
  retry,
  itemId,
  seed,
  seeds,
  groups,
  filters,
  matching,
  empty,
  notFound,
  setItem,
  setSeed,
  clear,
  back
} = useCaseScoring();
</script>

<template>
  <div class="space-y-6" data-test="scoring">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <UButton
        variant="ghost"
        color="neutral"
        icon="i-lucide-arrow-left"
        class="-ml-2"
        data-test="back-to-overview"
        @click="back"
        >{{ SCORING_TEXT.back }}</UButton
      >
      <FilterNote v-if="!error && filters.length" :filters="filters" :matching="matching" @clear="clear" />
    </div>
    <LoadError v-if="error" :error="error" />
    <template v-else>
      <UAlert
        v-if="empty"
        color="warning"
        variant="subtle"
        icon="i-lucide-search-x"
        :title="SCORING_TEXT.empty"
        data-test="no-match"
      />
      <template v-else-if="notFound">
        <UAlert
          color="warning"
          variant="subtle"
          icon="i-lucide-search-x"
          :title="notFound"
          data-test="scoring-not-found"
        />
        <ItemSwitcher :seed="seed" :seeds="seeds" :groups="groups" @item="setItem" @seed="setSeed" />
      </template>
      <template v-else-if="scoring">
        <ScoringHeader :scoring="scoring">
          <template #controls>
            <ItemSwitcher
              :item-id="itemId"
              :seed="seed"
              :seeds="seeds"
              :groups="groups"
              @item="setItem"
              @seed="setSeed"
            />
          </template>
        </ScoringHeader>
        <LoadError v-if="detailError" :error="detailError" retryable @retry="retry" />
        <template v-else-if="scoring.read">
          <ScoringQuestion :read="scoring.read" />
          <CheckTable :read="scoring.read" :sides="scoring.sides" />
        </template>
        <p v-else class="text-sm text-muted" data-test="scoring-loading">{{ SCORING_TEXT.loading }}</p>
        <div class="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          <SeedResults :rows="scoring.seeds" :baseline="scoring.sides[0]?.id" />
          <PointRule :counts="scoring.counts" />
        </div>
        <p class="text-xs text-muted" data-test="scoring-source">
          {{ SCORING_TEXT.source }}：{{ SPLIT_LABELS[scoring.split] }} · {{ scoring.itemId }} · {{ LABELLED_NOTE }}
        </p>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import ItemSwitcher from '@/components/ItemSwitcher.vue';
import LoadError from '@/components/LoadError.vue';
import WrittenCall from '@/components/WrittenCall.vue';
import { SPLIT_LABELS } from '@/constants';
import { useSelection } from '@/composables/useSelection';
import AnswerSides from './components/AnswerSides.vue';
import CheckTable from './components/CheckTable.vue';
import FilterNote from './components/FilterNote.vue';
import PairedExample from './components/PairedExample.vue';
import PointRule from './components/PointRule.vue';
import RewriteExamples from './components/RewriteExamples.vue';
import ScoringHeader from './components/ScoringHeader.vue';
import ScoringQuestion from './components/ScoringQuestion.vue';
import SeedResults from './components/SeedResults.vue';
import TechnicalDetails from './components/TechnicalDetails.vue';
import VersionButtons from './components/VersionButtons.vue';
import VersionDecisions from './components/VersionDecisions.vue';
import { ANSWER_TEXT, SCORING_TEXT } from './constants';
import { useCaseScoring } from './composables/useCaseScoring';

const {
  error,
  scoring,
  reviewNote,
  detailError,
  retry,
  itemId,
  seed,
  groups,
  filters,
  matching,
  outside,
  empty,
  notFound,
  versions,
  versionMode,
  versionDecisions,
  version,
  paired,
  shortcuts,
  comparison,
  setItem,
  setSeed,
  clear,
  back,
  openExample,
  rewrites,
  tryable,
  tryRewrite
} = useCaseScoring();
const { canShow } = useSelection();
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
      <FilterNote
        v-if="!error && filters.length"
        :filters="filters"
        :matching="matching"
        :outside="outside"
        @clear="clear"
      />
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
        <ItemSwitcher :seed="seed" :seeds="[]" :groups="groups" @item="setItem" @seed="setSeed" />
      </template>
      <template v-else-if="scoring">
        <ScoringHeader :scoring="scoring" :shortcuts="shortcuts" @item="setItem">
          <template #search>
            <ItemSwitcher :item-id="itemId" :seed="seed" :seeds="[]" :groups="groups" @item="setItem" />
          </template>
        </ScoringHeader>
        <p class="sr-only" aria-live="polite" data-test="scoring-live">
          {{ ANSWER_TEXT.live(scoring.itemId, version) }}
        </p>
        <LoadError v-if="detailError" :error="detailError" retryable @retry="retry" />
        <ScoringQuestion v-else-if="scoring.read" :read="scoring.read" />
        <p v-else class="text-sm text-muted" data-test="scoring-loading">{{ SCORING_TEXT.loading }}</p>
        <PairedExample v-if="paired" :paired="paired" :linkable="canShow('examples')" @open="openExample" />
        <VersionButtons
          v-if="versions.length && versionMode.above"
          :versions="versions"
          :mode="versionMode"
          @version="setSeed"
        />
        <AnswerSides :answers="scoring.answers" :version="version" :columns="versionMode.columns">
          <template v-if="versions.length && !versionMode.above" #versions>
            <VersionButtons :versions="versions" :mode="versionMode" @version="setSeed" />
          </template>
        </AnswerSides>
        <RewriteExamples v-if="rewrites" :view="rewrites" :tryable="tryable" @try="tryRewrite" />
        <VersionDecisions
          v-if="versionDecisions?.length"
          :decisions="versionDecisions"
          :name="scoring.answers[1]?.name ?? ''"
        />
        <PointRule :counts="scoring.counts" :version="version" :columns="versionMode.columns" />
        <TechnicalDetails :comparison="comparison">
          <template v-if="scoring.read">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-test="scoring-gold-calls">
              <span class="text-sm text-muted">{{ SCORING_TEXT.goldCalls }}</span>
              <WrittenCall v-for="(call, index) in scoring.read.gold.calls" :key="index" :call="call" />
            </div>
            <CheckTable :read="scoring.read" :sides="scoring.sides" />
          </template>
          <SeedResults :rows="scoring.seeds" :baseline="scoring.sides[0]?.id" />
        </TechnicalDetails>
        <p class="text-xs text-muted" data-test="scoring-source">
          {{ SCORING_TEXT.source }}：{{ SPLIT_LABELS[scoring.split] }} · {{ scoring.itemId
          }}<template v-if="reviewNote"> · {{ reviewNote }}</template>
        </p>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import ItemSwitcher from '@/components/ItemSwitcher.vue';
import LoadError from '@/components/LoadError.vue';
import { FIRST_SCREEN_SCORE_ID, SPLIT_LABELS } from '@/constants';
import { useSelection } from '@/composables/useSelection';
import DecisionCard from './components/DecisionCard.vue';
import FindingBlock from './components/FindingBlock.vue';
import FindingText from './components/FindingText.vue';
import FormatGapCard from './components/FormatGapCard.vue';
import OtherExperimentNote from './components/OtherExperimentNote.vue';
import WholeSetCard from './components/WholeSetCard.vue';
import { GENERIC_TITLE, LIMITS, OVERVIEW_TEXT } from './constants';
import { useOverview } from './composables/useOverview';
import { useRegressedCase, useScoreEntry, useShowcase } from './composables/useShowcase';
import { useTotals } from './composables/useTotals';

const showcase = useShowcase();
const { decision, detailError, retry, itemId, seed, seeds, groups, notFound, split, setItem, setSeed } = showcase;
const regressed = useRegressedCase(decision);
const { error: totalsError, totals, toGrid } = useTotals();
const { error, risks, findings, limitations, canOpen, open } = useOverview();
const { canShow } = useSelection();
const scorable = canShow('cases');
const score = useScoreEntry();
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-4" data-test="first-screen">
      <LoadError v-if="showcase.error.value" :error="showcase.error.value" />
      <template v-else>
        <div class="space-y-1">
          <h3 class="text-2xl font-bold sm:text-3xl" data-test="showcase-title">
            {{ decision?.title ?? GENERIC_TITLE }}
          </h3>
          <p class="text-sm text-muted" data-test="showcase-task">{{ OVERVIEW_TEXT.task }}</p>
        </div>
        <template v-if="notFound">
          <UAlert
            color="warning"
            variant="subtle"
            icon="i-lucide-search-x"
            :title="notFound"
            data-test="item-not-found"
          />
          <ItemSwitcher :seed="seed" :seeds="seeds" :groups="groups" @item="setItem" @seed="setSeed" />
        </template>
        <DecisionCard
          v-else-if="decision"
          :decision="decision"
          :error="detailError"
          :scorable="scorable"
          :score-id="FIRST_SCREEN_SCORE_ID"
          @retry="retry"
          @score="button => decision && score(decision, button)"
        >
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
        </DecisionCard>
      </template>
      <LoadError v-if="totalsError" :error="totalsError" />
      <div v-else-if="totals" class="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <WholeSetCard :totals="totals" />
        <FormatGapCard v-if="totals.baselineCounts" :counts="totals.baselineCounts" @grid="toGrid" />
      </div>
      <p v-if="split" class="text-xs text-muted" data-test="limits">
        {{ SPLIT_LABELS[split] }} · {{ LIMITS.labelled }} · {{ LIMITS.interval }}
      </p>
    </div>

    <UCollapsible
      v-if="regressed.decision.value"
      v-show="!regressed.repeated.value"
      class="space-y-3"
      data-test="regressed-case"
    >
      <UButton
        color="neutral"
        variant="soft"
        block
        class="justify-between"
        trailing-icon="i-lucide-chevron-down"
        data-test="regressed-toggle"
      >
        <span class="truncate text-left">
          {{ OVERVIEW_TEXT.regressedCase }}
          <span class="ml-2 font-mono text-muted">{{ regressed.decision.value.itemId }}</span>
          <span class="ml-2 text-muted">{{ regressed.decision.value.summary }}</span>
        </span>
      </UButton>
      <template #content>
        <DecisionCard
          :decision="regressed.decision.value"
          :error="regressed.error.value"
          :scorable="scorable"
          @retry="regressed.retry"
          @score="button => regressed.decision.value && score(regressed.decision.value, button)"
        />
      </template>
    </UCollapsible>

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
  </div>
</template>

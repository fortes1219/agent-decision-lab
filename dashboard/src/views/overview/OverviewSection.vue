<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import SourceValue from '@/components/SourceValue.vue';
import { SPLIT_LABELS } from '@/constants';
import { useResultVersion } from '@/composables/useResultVersion';
import { useSelection } from '@/composables/useSelection';
import { formatNum } from '@/format';
import ExamCard from './components/ExamCard.vue';
import TeachingCard from './components/TeachingCard.vue';
import WholeResultStrip from './components/WholeResultStrip.vue';
import { GENERIC_TITLE, GUIDE_GRID, GUIDE_TEXT, LIMITS_TEXT } from './constants';
import { useGuide } from './composables/useGuide';
import { useScoreEntry } from './composables/useScoreEntry';
import { useTotals } from './composables/useTotals';

/**
 * The guide (spec 4.1): a title that asks the test item's question, a line on how many items taught
 * and examined the model, the training item beside the test item, the whole test set, then the limits.
 * It has no menus: every button is a question of its own.
 */
const { error, detailError, retry, split, reviewNote, trainCount, testCount, teaching, exam, regressed } = useGuide();
const { error: totalsError, totals, toGrid } = useTotals();
const { version } = useResultVersion();
const { canShow, show } = useSelection();
const scorable = canShow('cases');
const linkable = canShow('examples');
const score = useScoreEntry();
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-2">
      <h2 class="text-2xl font-bold sm:text-4xl" data-test="guide-title">{{ exam?.title ?? GENERIC_TITLE }}</h2>
      <p v-if="trainCount && testCount" class="text-muted" data-test="guide-intro">
        {{ GUIDE_TEXT.introTrain
        }}<SourceValue :text="formatNum(trainCount.value, 'count')" :data-ref="trainCount.ref" format="count" />{{
          GUIDE_TEXT.introTest
        }}<SourceValue :text="formatNum(testCount.value, 'count')" :data-ref="testCount.ref" format="count" />{{
          GUIDE_TEXT.introEnd
        }}
      </p>
    </div>

    <LoadError v-if="error" :error="error" />
    <div v-else :class="GUIDE_GRID">
      <TeachingCard
        v-if="teaching"
        :teaching="teaching"
        :count="trainCount"
        :linkable="linkable"
        @examples="show('examples', { example: teaching.itemId })"
      />
      <ExamCard
        v-if="exam"
        :exam="exam"
        :count="testCount"
        :error="detailError"
        :scorable="scorable"
        :regressed="regressed"
        @retry="retry"
        @score="score"
      />
    </div>

    <LoadError v-if="totalsError" :error="totalsError" />
    <WholeResultStrip v-else-if="totals" :totals="totals" @results="toGrid" />

    <p v-if="split" class="text-xs text-muted" data-test="limits">
      {{ SPLIT_LABELS[split] }}<template v-if="reviewNote"> · {{ reviewNote }}</template>
      <template v-if="version">
        ·
        <ULink :to="version.commitUrl" target="_blank" class="font-mono" data-test="limits-version"
          >{{ LIMITS_TEXT.version }}{{ version.shortCommit }}</ULink
        >
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import { dot, defineChart, link, ruleX, text } from '@tanstack/charts';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal';
import { scalePoint } from '@tanstack/charts/scales/point';
import { computed, ref, useTemplateRef } from 'vue';
import SourceValue from '@/components/SourceValue.vue';
import { formatNum, formatPp, formatRange } from '@/format';
import { PERCENT_POINTS } from '@/format/constants';
import { VerdictSchema } from '@/service/schema/common';
import { SPLIT_LABELS } from '@/constants';
import {
  DIFF_AXIS_PADDING,
  DIFF_CHART_INSET,
  DIFF_CHART_PADDING,
  DIFF_DOT_RADIUS,
  DIFF_LABEL_OFFSET,
  DIFF_LABEL_SIZE,
  DIFF_ROW_HEIGHT,
  DIFF_STROKE_WIDTH,
  DIFF_TEXT,
  FOCUS_ONLY,
  VERDICT_COLORS
} from '../constants';
import { rangeOf, type DiffRow } from '../composables/diff';
import VerdictLabel from './VerdictLabel.vue';

/**
 * Comparisons as points with their intervals on one zero line (spec section 7), or as a table of
 * the same rows. When openable, each row opens its pair of runs in the cases section.
 */
const props = defineProps<{ rows: DiffRow[]; openable: boolean; selected?: string; showSplit?: boolean }>();
const emit = defineEmits<{ open: [row: DiffRow, from: HTMLElement] }>();

/** The chart itself takes the focus back when the reader returns from a point it opened. */
const chartBox = useTemplateRef('chartBox');

const mode = ref<'chart' | 'table'>('chart');
const modes = [
  { label: DIFF_TEXT.chart, value: 'chart' },
  { label: DIFF_TEXT.table, value: 'table' }
];

/** Rows with all three numbers; the table still lists the others with the reason they are missing. */
const points = computed(() =>
  props.rows.flatMap(row =>
    typeof row.diff === 'number' && typeof row.low === 'number' && typeof row.high === 'number'
      ? [
          {
            id: row.id,
            label: row.label,
            diff: row.diff * PERCENT_POINTS,
            low: row.low * PERCENT_POINTS,
            high: row.high * PERCENT_POINTS,
            verdict: row.verdict
          }
        ]
      : []
  )
);

/**
 * Each comparison's name sits above its interval, from the chart's left edge, so a long name never
 * narrows the plot on a phone.
 */
const domain = computed(() => [
  Math.min(0, ...points.value.map(point => point.low)),
  Math.max(0, ...points.value.map(point => point.high))
]);
const left = computed(() => domain.value[0]);

const definition = computed(() =>
  defineChart({
    marks: [
      ruleX([0]),
      text(points.value, {
        x: () => left.value,
        y: 'label',
        text: 'label',
        anchor: 'start',
        dy: -DIFF_LABEL_OFFSET,
        fontSize: DIFF_LABEL_SIZE
      }),
      link(points.value, {
        x1: 'low',
        x2: 'high',
        y1: 'label',
        y2: 'label',
        color: 'verdict',
        strokeWidth: DIFF_STROKE_WIDTH
      }),
      dot(points.value, { x: 'diff', y: 'label', color: 'verdict', key: 'id', r: DIFF_DOT_RADIUS })
    ],
    scales: {
      x: {
        scale: () => scaleLinear().domain(domain.value),
        axis: { label: DIFF_TEXT.axis, ticks: { format: (value: number) => formatPp(value / PERCENT_POINTS) } }
      },
      y: { scale: () => scalePoint().padding(DIFF_AXIS_PADDING), axis: false }
    },
    margin: { left: DIFF_CHART_INSET, right: DIFF_CHART_INSET },
    color: {
      scale: scaleOrdinal()
        .domain(VerdictSchema.options)
        .range(VerdictSchema.options.map(verdict => VERDICT_COLORS[verdict]))
    }
  })
);

const height = computed(() => props.rows.length * DIFF_ROW_HEIGHT + DIFF_CHART_PADDING);

function openPoint(point: { datum: { id: string } } | null) {
  const row = props.rows.find(candidate => candidate.id === point?.datum.id);
  return props.openable && row && chartBox.value && emit('open', row, chartBox.value);
}

const columns = computed<TableColumn<DiffRow>[]>(() => [
  { id: 'label', header: DIFF_TEXT.comparison },
  ...(props.showSplit ? [{ id: 'split', header: DIFF_TEXT.split }] : []),
  { id: 'diff', header: DIFF_TEXT.diff },
  { id: 'interval', header: DIFF_TEXT.interval },
  { id: 'verdict', header: DIFF_TEXT.verdict },
  { id: 'regressed', header: DIFF_TEXT.regressed },
  { id: 'improved', header: DIFF_TEXT.improved },
  { id: 'resamples', header: DIFF_TEXT.resamples },
  ...(props.openable ? [{ id: 'open', header: '' }] : [])
]);

/** A row's button opens its cases; it takes the focus back on return. */
const onOpen = (row: DiffRow, event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('open', row, event.currentTarget);

/** The table's slots give the row untyped; this reads it back as a DiffRow. */
const rowOf = (row: { original: DiffRow }) => row.original;

const meta = computed(() => ({
  class: { tr: (row: { original: DiffRow }) => (row.original.id === props.selected ? 'bg-elevated' : '') }
}));
</script>

<template>
  <div class="space-y-3">
    <UTabs v-model="mode" :items="modes" :content="false" size="xs" class="w-fit" data-test="diff-mode" />
    <div v-if="mode === 'chart'" ref="chartBox" :tabindex="FOCUS_ONLY" class="outline-none">
      <UChart
        :definition="definition"
        :height="height"
        :aria-label="DIFF_TEXT.diff"
        data-test="diff-chart"
        @select="openPoint"
      />
    </div>
    <UTable v-else :data="rows" :columns="columns" :meta="meta" class="text-sm" data-test="diff-table">
      <template #label-cell="{ row }">
        <span class="font-medium">{{ rowOf(row).label }}</span>
      </template>
      <template #split-cell="{ row }">
        {{ SPLIT_LABELS[rowOf(row).split] }}
        <SourceValue :text="formatNum(rowOf(row).count, 'count')" :data-ref="rowOf(row).refs.count" format="count" />
      </template>
      <template #diff-cell="{ row }">
        <SourceValue
          :text="formatNum(rowOf(row).diff, 'pp')"
          :data-ref="rowOf(row).refs.diff"
          format="pp"
          :source="rowOf(row).source"
        />
      </template>
      <template #interval-cell="{ row }">
        <SourceValue :text="formatNum(rowOf(row).low, 'pp')" :data-ref="rowOf(row).refs.low" format="pp" />
        至
        <SourceValue :text="formatNum(rowOf(row).high, 'pp')" :data-ref="rowOf(row).refs.high" format="pp" />
      </template>
      <template #verdict-cell="{ row }">
        <VerdictLabel :verdict="rowOf(row).verdict" :data-test="`verdict-${rowOf(row).id}`" />
      </template>
      <template #regressed-cell="{ row }">
        <SourceValue
          :text="formatRange(rangeOf(rowOf(row).counts, 'regressed'))"
          :data-ref="rowOf(row).refs.regressed"
          format="range"
        />
      </template>
      <template #improved-cell="{ row }">
        <SourceValue
          :text="formatRange(rangeOf(rowOf(row).counts, 'improved'))"
          :data-ref="rowOf(row).refs.improved"
          format="range"
        />
      </template>
      <template #resamples-cell="{ row }">
        <SourceValue
          :text="formatNum(rowOf(row).validResamples, 'count')"
          :data-ref="rowOf(row).refs.resamples"
          format="count"
        />
      </template>
      <template #open-cell="{ row }">
        <UButton
          size="xs"
          variant="ghost"
          trailing-icon="i-lucide-arrow-down-right"
          :data-test="`open-cases-${rowOf(row).id}`"
          @click="onOpen(rowOf(row), $event)"
          >{{ DIFF_TEXT.open }}</UButton
        >
      </template>
    </UTable>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { refOf, type RefStep } from '@/service/ref';
import type { Scalar } from '@/service/schema/common';
import { ABLATION_TEXT, ACCORDION_UI, DIFF_TEXT } from '../constants';
import type { AblationDetail } from '../composables/useAblation';
import type { DiffRow } from '../composables/diff';
import VerdictLabel from './VerdictLabel.vue';

/** Each ablation, expandable: what it asks, what changed, every metric and how often raw outputs agreed. */
const props = defineProps<{ details: AblationDetail[]; openable: boolean }>();
const emit = defineEmits<{ open: [row: DiffRow, from: HTMLElement] }>();

/** The button that opened the cases takes the focus back on return. */
const onOpen = (row: DiffRow, event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('open', row, event.currentTarget);

const items = computed(() => props.details.map(detail => ({ label: detail.title, value: detail.comparison, detail })));
const scalar = (value: Scalar) => String(value);
const ablationRef = (comparison: string, ...rest: RefStep[]) =>
  refOf('experiments.json', ['ablations', 'comparison', comparison], ...rest);
const agreementRef = (comparison: string, run: string, field: string) =>
  refOf('experiments.json', ['comparisons', 'id', comparison], ['raw_output_agreement', 'candidate_run', run], field);
</script>

<template>
  <UAccordion :items="items" type="multiple" :unmount-on-hide="false" :ui="ACCORDION_UI" data-test="ablation-details">
    <template #default="{ item }">
      <span class="flex items-center gap-2">
        <span class="font-medium">{{ item.label }}</span>
        <UBadge v-if="item.detail.several" color="warning" variant="subtle" size="sm">{{
          ABLATION_TEXT.several
        }}</UBadge>
      </span>
    </template>
    <template #body="{ item }">
      <div class="space-y-3 text-xs" :data-test="`ablation-${item.detail.comparison}`">
        <p>{{ item.detail.question }}</p>
        <ul v-if="item.detail.notes.length" class="list-inside list-disc text-muted">
          <li v-for="note in item.detail.notes" :key="note">{{ note }}</li>
        </ul>
        <dl v-if="item.detail.changes.length" class="grid grid-cols-[auto_auto_auto] gap-x-4 gap-y-0.5 wrap-anywhere">
          <dt class="text-muted">{{ ABLATION_TEXT.field }}</dt>
          <dt class="text-muted">{{ ABLATION_TEXT.baseline }}</dt>
          <dt class="text-muted">{{ ABLATION_TEXT.candidate }}</dt>
          <template v-for="change in item.detail.changes" :key="change.field">
            <dd class="font-mono">{{ change.field }}</dd>
            <dd>
              <SourceValue
                :text="scalar(change.baseline)"
                :data-ref="ablationRef(item.detail.comparison, ['changes', 'field', change.field], 'baseline')"
                format="scalar"
              />
            </dd>
            <dd>
              <SourceValue
                :text="scalar(change.candidate)"
                :data-ref="ablationRef(item.detail.comparison, ['changes', 'field', change.field], 'candidate')"
                format="scalar"
              />
            </dd>
          </template>
        </dl>
        <div>
          <p class="mb-1 font-medium">{{ ABLATION_TEXT.metrics }}</p>
          <dl class="grid grid-cols-[auto_auto_auto_auto] gap-x-4 gap-y-0.5">
            <template v-for="row in item.detail.metrics" :key="row.refs.diff">
              <dt>{{ row.label }}</dt>
              <dd><SourceValue :text="formatNum(row.diff, 'pp')" :data-ref="row.refs.diff" format="pp" /></dd>
              <dd>
                <SourceValue :text="formatNum(row.low, 'pp')" :data-ref="row.refs.low" format="pp" />
                至
                <SourceValue :text="formatNum(row.high, 'pp')" :data-ref="row.refs.high" format="pp" />
              </dd>
              <dd><VerdictLabel :verdict="row.verdict" /></dd>
            </template>
          </dl>
        </div>
        <p v-for="agreement in item.detail.agreement" :key="agreement.candidate_run">
          {{ ABLATION_TEXT.agreement }}
          <span class="font-mono">{{ agreement.baseline_run }} → {{ agreement.candidate_run }}</span>
          <SourceValue
            :text="formatNum(agreement.same, 'count')"
            :data-ref="agreementRef(item.detail.comparison, agreement.candidate_run, 'same')"
            format="count"
          />
          /
          <SourceValue
            :text="formatNum(agreement.count, 'count')"
            :data-ref="agreementRef(item.detail.comparison, agreement.candidate_run, 'count')"
            format="count"
          />
          {{ ABLATION_TEXT.items }}
        </p>
        <UButton
          v-if="openable && item.detail.metrics[0]"
          size="xs"
          variant="soft"
          trailing-icon="i-lucide-arrow-down-right"
          @click="onOpen(item.detail.metrics[0], $event)"
          >{{ DIFF_TEXT.open }}</UButton
        >
      </div>
    </template>
  </UAccordion>
</template>

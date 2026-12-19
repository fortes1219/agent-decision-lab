<script setup lang="ts">
import { formatNum } from '@/format';
import type { Count, Source } from '@/service/schema/common';

/**
 * A number on the page and where it comes from. It takes the size, weight and colour of the text
 * around it, so a number in a heading reads as part of the heading. `dataRef` is its place in the exported files
 * (`file:path`), `format` how it was written; tests read both to check the text against the file.
 */
defineProps<{
  text: string;
  dataRef: string;
  format: string;
  /** The result file and field the exporter read it from, and the run. */
  source?: Source;
  /** What the rate is out of, and the unit counted: items or decisions. */
  denominator?: Count;
  unit?: string;
}>();
</script>

<template>
  <UPopover>
    <UButton
      variant="link"
      color="neutral"
      class="p-0 text-[length:inherit] text-inherit tabular-nums [font-weight:inherit]"
      :data-ref="dataRef"
      :data-format="format"
      data-test="source-value"
      >{{ text }}</UButton
    >
    <template #content>
      <dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-3 text-xs" data-test="source-detail">
        <dt class="text-muted">匯出位置</dt>
        <dd class="font-mono break-all">{{ dataRef }}</dd>
        <template v-if="source">
          <dt class="text-muted">來源檔</dt>
          <dd class="font-mono break-all">{{ source.file }}</dd>
          <dt class="text-muted">欄位</dt>
          <dd class="font-mono break-all">{{ source.field }}</dd>
        </template>
        <template v-if="source?.run">
          <dt class="text-muted">run</dt>
          <dd class="font-mono">{{ source.run }}</dd>
        </template>
        <template v-if="denominator !== undefined">
          <dt class="text-muted">分母</dt>
          <dd class="tabular-nums">{{ formatNum(denominator, 'count') }} {{ unit }}</dd>
        </template>
      </dl>
    </template>
  </UPopover>
</template>

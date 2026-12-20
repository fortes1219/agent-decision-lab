<script setup lang="ts">
import { computed } from 'vue';
import { DRAWER_UI, EXAMPLES_TEXT, NARROW_HIDDEN } from '../constants';
import type { ExampleDetail } from '../composables/library';

/**
 * One training item in a drawer beside the list (spec section 3, 追溯路徑): the prompt as trained on,
 * the JSON annotation the model was taught, each call's arguments, and the items before and after it.
 */
defineProps<{ detail: ExampleDetail; neighbours: { previous?: string; next?: string } }>();
const emit = defineEmits<{ close: []; item: [id: string] }>();
const onOpenChange = (open: boolean) => open || emit('close');

const columns = computed(() => [
  { accessorKey: 'name', header: EXAMPLES_TEXT.argument },
  { accessorKey: 'field', header: EXAMPLES_TEXT.field, meta: { class: { th: NARROW_HIDDEN, td: NARROW_HIDDEN } } },
  { accessorKey: 'value', header: EXAMPLES_TEXT.value }
]);
</script>

<template>
  <USlideover :open="true" :ui="DRAWER_UI" :title="detail.itemId" @update:open="onOpenChange">
    <template #title>
      <span class="font-mono" data-test="example-drawer-item">{{ detail.itemId }}</span>
    </template>
    <template #description>
      <span class="sr-only" aria-live="polite">{{ EXAMPLES_TEXT.live(detail.itemId) }}</span>
    </template>
    <template #body>
      <div class="space-y-5" data-test="example-drawer">
        <div class="space-y-1">
          <p class="text-xs text-muted">{{ EXAMPLES_TEXT.prompt }}</p>
          <p class="text-lg font-semibold" data-test="example-drawer-prompt">{{ detail.prompt }}</p>
        </div>
        <div class="space-y-1">
          <p class="text-xs text-muted">{{ EXAMPLES_TEXT.annotation }}</p>
          <pre
            class="overflow-x-auto rounded-md bg-elevated p-3 font-mono text-xs"
            data-test="example-drawer-annotation"
            >{{ detail.annotation }}</pre>
        </div>
        <div class="space-y-3">
          <p class="text-xs text-muted">{{ EXAMPLES_TEXT.calls }}</p>
          <div
            v-for="(call, index) in detail.calls"
            :key="index"
            class="space-y-1"
            :data-test="`example-drawer-call-${index}`"
          >
            <p class="text-sm font-medium">{{ EXAMPLES_TEXT.call(index + 1, call.sentence) }}</p>
            <UTable v-if="call.rows.length" :data="call.rows" :columns="columns" class="text-sm">
              <template #field-cell="{ row }">
                <code class="font-mono text-xs">{{ row.original.field }}</code>
              </template>
              <template #value-cell="{ row }">
                <code class="font-mono text-xs break-all">{{ row.original.value }}</code>
              </template>
            </UTable>
            <p v-else class="text-sm text-muted">{{ EXAMPLES_TEXT.noArguments }}</p>
          </div>
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full gap-2">
        <UButton
          size="sm"
          variant="outline"
          color="neutral"
          icon="i-lucide-chevron-left"
          :disabled="!neighbours.previous"
          data-test="example-previous"
          @click="neighbours.previous && emit('item', neighbours.previous)"
          >{{ EXAMPLES_TEXT.previous }}</UButton
        >
        <UButton
          size="sm"
          variant="outline"
          color="neutral"
          trailing-icon="i-lucide-chevron-right"
          :disabled="!neighbours.next"
          data-test="example-next"
          @click="neighbours.next && emit('item', neighbours.next)"
          >{{ EXAMPLES_TEXT.next }}</UButton
        >
      </div>
    </template>
  </USlideover>
</template>

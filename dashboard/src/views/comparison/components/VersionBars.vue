<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { RESULTS_TEXT, VERSION_BAR_UI } from '../constants';
import type { Selection } from '@/service/schema/selection';
import type { Headline, ResultLinks, VersionBar } from '../composables/useResults';

/**
 * The three versions (spec 4.2, item 2): one bar each with its items right, all items and its rate;
 * the three took the same test, each version's wrong items in the test library, and a way to an
 * item they answered differently.
 */
const props = defineProps<{
  versions: VersionBar[];
  count: Headline['count'];
  linkable: boolean;
  links?: ResultLinks['versions'];
}>();
const emit = defineEmits<{ differing: [button: HTMLElement]; open: [selection: Selection, button: HTMLElement] }>();

/** A version's wrong items in the test library, found by its run. */
const linkAt = (run: string) => props.links?.find(entry => entry.run === run)?.link;
const onOpen = (run: string, event: MouseEvent) => {
  const link = linkAt(run);
  return link && event.currentTarget instanceof HTMLElement && emit('open', link.selection, event.currentTarget);
};

/** The button that left, so the way back can put the focus on it. */
const onClick = (event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('differing', event.currentTarget);
</script>

<template>
  <div class="space-y-3" data-test="version-bars">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <p class="font-semibold">{{ RESULTS_TEXT.versions }}</p>
      <UButton
        v-if="linkable"
        variant="link"
        size="sm"
        class="p-0"
        trailing-icon="i-lucide-arrow-right"
        data-test="to-differing"
        @click="onClick"
        >{{ RESULTS_TEXT.differing }}</UButton
      >
    </div>
    <div v-for="version in versions" :key="version.run" class="space-y-1" :data-test="`version-bar-${version.run}`">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span class="font-medium">{{ version.name }}</span>
        <span>
          {{ RESULTS_TEXT.correct }}
          <SourceValue :text="formatNum(version.exact, 'count')" :data-ref="version.refs.exact" format="count" />{{
            RESULTS_TEXT.of
          }}<SourceValue :text="formatNum(version.total, 'count')" :data-ref="version.refs.total" format="count" />
          {{ RESULTS_TEXT.items }} ·
          <SourceValue :text="formatNum(version.rate, 'percent')" :data-ref="version.rateRef" format="percent" />
        </span>
      </div>
      <UProgress v-if="typeof version.rate === 'number'" :model-value="version.rate" :max="1" :ui="VERSION_BAR_UI" />
      <UButton
        v-if="linkAt(version.run)"
        variant="link"
        size="sm"
        class="p-0"
        trailing-icon="i-lucide-arrow-right"
        :data-test="`open-version-wrong-${version.run}`"
        @click="onOpen(version.run, $event)"
        >{{ linkAt(version.run)?.text }}</UButton
      >
    </div>
    <p class="text-xs text-muted" data-test="versions-note">
      {{ RESULTS_TEXT.versionsNote
      }}<SourceValue :text="formatNum(count.value, 'count')" :data-ref="count.ref" format="count" />{{
        RESULTS_TEXT.versionsNoteAfter
      }}
    </p>
  </div>
</template>

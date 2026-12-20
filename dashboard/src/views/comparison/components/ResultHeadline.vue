<script setup lang="ts">
import SourceValue from '@/components/SourceValue.vue';
import { formatNum } from '@/format';
import { RESULTS_TEXT } from '../constants';
import type { Selection } from '@/service/schema/selection';
import type { Headline, LibraryLink, ResultLinks } from '../composables/useResults';

/**
 * The three numbers (spec 4.2, item 1): the original model's rate and items right, the versions'
 * average, and how far apart they are, written as the two rates subtracted. Each opens the test
 * items behind it when links are given.
 */
defineProps<{ headline: Headline; links?: ResultLinks }>();
const emit = defineEmits<{ open: [selection: Selection, button: HTMLElement] }>();

/** A number's way into the test library; the button that left gets the focus back on return. */
const onOpen = (link: LibraryLink, event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('open', link.selection, event.currentTarget);
</script>

<template>
  <div class="grid gap-4 md:grid-cols-3" data-test="result-headline">
    <div class="rounded-lg border border-default p-4" data-test="headline-baseline">
      <p class="text-sm text-muted">{{ headline.baseline.name }}</p>
      <p class="text-3xl font-bold">
        <SourceValue
          :text="formatNum(headline.baseline.value, 'percent')"
          :data-ref="headline.baseline.ref"
          format="percent"
        />
      </p>
      <p v-for="count in headline.baseline.counts" :key="count.run" class="text-sm">
        {{ RESULTS_TEXT.correct }}
        <SourceValue :text="formatNum(count.exact, 'count')" :data-ref="count.refs.exact" format="count" />{{
          RESULTS_TEXT.of
        }}<SourceValue :text="formatNum(count.total, 'count')" :data-ref="count.refs.total" format="count" />
        {{ RESULTS_TEXT.items }}
      </p>
      <UButton
        v-if="links?.baseline"
        variant="link"
        size="sm"
        class="mt-2 p-0"
        trailing-icon="i-lucide-arrow-right"
        data-test="open-baseline-wrong"
        @click="onOpen(links.baseline, $event)"
        >{{ links.baseline.text }}</UButton
      >
    </div>
    <div class="rounded-lg border border-default p-4" data-test="headline-average">
      <p class="text-sm text-muted">{{ headline.average.name }} · {{ RESULTS_TEXT.average }}</p>
      <p class="text-3xl font-bold">
        <SourceValue
          :text="formatNum(headline.average.value, 'percent')"
          :data-ref="headline.average.ref"
          format="percent"
        />
      </p>
      <UButton
        v-if="links?.average"
        variant="link"
        size="sm"
        class="mt-2 p-0"
        trailing-icon="i-lucide-arrow-right"
        data-test="open-average-wrong"
        @click="onOpen(links.average, $event)"
        >{{ links.average.text }}</UButton
      >
    </div>
    <div v-if="headline.diff" class="rounded-lg bg-night p-4 text-white" data-test="headline-diff">
      <p class="text-sm text-white/70">{{ RESULTS_TEXT.diff }}</p>
      <p class="text-3xl font-bold">
        <SourceValue
          :text="formatNum(headline.diff.value, 'pp')"
          :data-ref="headline.diff.ref"
          format="pp"
          :source="headline.diff.source"
        />
      </p>
      <p class="text-sm text-white/80" data-test="headline-subtraction">
        <SourceValue
          :text="formatNum(headline.average.value, 'percent')"
          :data-ref="headline.average.ref"
          format="percent"
        />
        {{ RESULTS_TEXT.minus }}
        <SourceValue
          :text="formatNum(headline.baseline.value, 'percent')"
          :data-ref="headline.baseline.ref"
          format="percent"
        />
      </p>
      <UButton
        v-if="links?.diff"
        variant="link"
        size="sm"
        class="mt-2 p-0 text-white hover:text-white/80"
        trailing-icon="i-lucide-arrow-right"
        data-test="open-changed"
        @click="onOpen(links.diff, $event)"
        >{{ links.diff.text }}</UButton
      >
    </div>
  </div>
</template>

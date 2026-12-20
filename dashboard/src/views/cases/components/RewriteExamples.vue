<script setup lang="ts">
import { REWRITE_LIMITS, REWRITE_SOURCES, REWRITE_TEXT } from '../constants';
import type { RewriteView } from '../composables/rewrites';

/**
 * How the item could be asked better (spec 4.7): demonstration wordings from vague to clear, each
 * with the expected decision and both models' measured answers, the setting they ran in, the slice
 * of items shaped like this one, and the limits. Counted in no metric.
 */
defineProps<{ view: RewriteView; tryable: boolean }>();
const emit = defineEmits<{ try: [prompt: string, button: HTMLElement] }>();
const tryOut = (prompt: string, event: MouseEvent) =>
  event.currentTarget instanceof HTMLElement && emit('try', prompt, event.currentTarget);
</script>

<template>
  <section class="space-y-4" data-test="rewrites">
    <div class="space-y-1">
      <div class="flex flex-wrap items-center gap-2">
        <h3 class="font-semibold">{{ REWRITE_TEXT.title }}</h3>
        <UBadge color="neutral" variant="subtle">{{ REWRITE_TEXT.badge }}</UBadge>
      </div>
      <p class="text-sm text-muted" data-test="rewrites-note">{{ REWRITE_TEXT.note }}</p>
      <p class="text-sm">
        {{ view.tag }}。<span class="text-muted">{{ REWRITE_TEXT.key }}：</span>{{ view.key }}
      </p>
    </div>

    <div
      v-for="rewrite in view.rewrites"
      :key="rewrite.level"
      class="space-y-3 rounded-lg border border-default p-4"
      :data-test="`rewrite-${rewrite.level}`"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <UBadge :color="rewrite.badge.color" variant="subtle">{{ rewrite.badge.label }}</UBadge>
          <UBadge v-if="rewrite.same" color="neutral" variant="outline">{{ REWRITE_TEXT.same }}</UBadge>
        </div>
        <UButton
          v-if="tryable"
          size="xs"
          variant="soft"
          icon="i-lucide-play"
          :data-test="`rewrite-try-${rewrite.level}`"
          @click="tryOut(rewrite.prompt, $event)"
          >{{ REWRITE_TEXT.tryIt }}</UButton
        >
      </div>
      <div class="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
        <div>
          <p class="text-xs text-muted">{{ REWRITE_TEXT.prompt }}</p>
          <p class="font-medium">{{ rewrite.prompt }}</p>
        </div>
        <div>
          <p class="text-xs text-muted">{{ REWRITE_TEXT.expected }}</p>
          <p>{{ rewrite.expected }}</p>
        </div>
      </div>
      <div class="space-y-2">
        <p class="text-xs text-muted">{{ REWRITE_TEXT.measured }}</p>
        <div class="grid gap-2 sm:grid-cols-2 [&>*]:min-w-0">
          <div
            v-for="side in rewrite.sides"
            :key="side.side"
            class="space-y-1 rounded-md bg-elevated/50 p-3 text-sm"
            :data-test="`rewrite-${rewrite.level}-${side.side}`"
          >
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-medium">{{ side.name }}</span>
              <UBadge :color="side.verdict.color" :icon="side.verdict.icon" variant="subtle" size="sm">{{
                side.verdict.label
              }}</UBadge>
            </div>
            <p>{{ side.sentence }}</p>
          </div>
        </div>
        <p v-if="rewrite.reproduction" class="text-xs text-muted" data-test="rewrite-reproduction">
          {{ rewrite.reproduction }}
        </p>
      </div>
    </div>

    <div class="space-y-3 text-sm wrap-anywhere">
      <div data-test="rewrites-setting">
        <p class="text-xs text-muted">{{ REWRITE_TEXT.setting }}</p>
        <p>{{ view.setting }}</p>
        <p v-for="model in view.models" :key="model">{{ model }}</p>
      </div>
      <div data-test="rewrites-slice">
        <p class="text-xs text-muted">{{ REWRITE_TEXT.slice }}</p>
        <template v-if="view.slice">
          <p>{{ view.slice.line }}</p>
          <p class="text-xs text-muted">{{ view.slice.source }}</p>
        </template>
        <p v-else>{{ REWRITE_TEXT.noSlice }}</p>
      </div>
      <div>
        <p class="text-xs text-muted">{{ REWRITE_TEXT.limits }}</p>
        <ul class="list-disc space-y-1 pl-5">
          <li v-for="limit in REWRITE_LIMITS" :key="limit">{{ limit }}</li>
        </ul>
      </div>
      <div>
        <p class="text-xs text-muted">{{ REWRITE_TEXT.sources }}</p>
        <ul class="space-y-1">
          <li v-for="source in REWRITE_SOURCES" :key="source.href">
            <ULink :to="source.href" target="_blank" class="underline">{{ source.label }}</ULink>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

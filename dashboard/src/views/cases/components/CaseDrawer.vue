<script setup lang="ts">
import LoadError from '@/components/LoadError.vue';
import type { AppError } from '@/service/error';
import type { VersionButton } from '../composables/answers';
import type { Scoring } from '../composables/scoring';
import { DRAWER_UI, LIST_TEXT, SCORING_TEXT } from '../constants';
import AnswerSides from './AnswerSides.vue';
import CheckTable from './CheckTable.vue';
import ScoringQuestion from './ScoringQuestion.vue';

/**
 * One test item in a drawer beside the list (spec section 3, 追溯路徑): the question and gold answer,
 * both sides' decisions and why, their error tags, the item's verdict at every version (the list's
 * version stays as chosen), both raw outputs with
 * the scorer's checks, the items before and after it, and the way to its whole scoring page.
 */
defineProps<{
  preview: Scoring;
  error?: AppError | null;
  neighbours: { previous?: string; next?: string };
  versions: VersionButton[];
  tags: { name: string; tags: string[] }[];
}>();
const emit = defineEmits<{
  close: [];
  item: [id: string];
  open: [button: HTMLElement];
  retry: [];
}>();
const onOpen = (event: MouseEvent) => event.currentTarget instanceof HTMLElement && emit('open', event.currentTarget);
const onOpenChange = (open: boolean) => open || emit('close');

const NO_COLUMN_VERSION = [false, false] as const;

/**
 * Closing does not hand the focus back to what had it before the drawer opened: after a visit to the
 * scoring that is the screen's heading, at the top. The list gives the focus to the item's row itself.
 */
const KEEP_FOCUS_ON_CLOSE = { onCloseAutoFocus: (event: Event) => event.preventDefault() };
</script>

<template>
  <USlideover
    :open="true"
    :ui="DRAWER_UI"
    :title="preview.itemId"
    :content="KEEP_FOCUS_ON_CLOSE"
    @update:open="onOpenChange"
  >
    <template #title>
      <span class="flex items-center gap-2">
        <span class="font-mono" data-test="case-preview-item">{{ preview.itemId }}</span>
        <UBadge :color="preview.status.color" variant="subtle" :icon="preview.status.icon">{{
          preview.status.label
        }}</UBadge>
      </span>
    </template>
    <template #description>
      <span class="sr-only" aria-live="polite" data-test="case-live">{{ LIST_TEXT.live(preview.itemId) }}</span>
    </template>
    <template #body>
      <div class="space-y-5" data-test="case-preview">
        <LoadError v-if="error" :error="error" retryable @retry="$emit('retry')" />
        <ScoringQuestion v-else-if="preview.read" :read="preview.read" :pinned="false" />
        <p v-else class="text-sm text-muted" data-test="case-preview-loading">{{ SCORING_TEXT.loading }}</p>
        <AnswerSides :answers="preview.answers" version="" :columns="NO_COLUMN_VERSION" />
        <div v-if="tags.some(side => side.tags.length)" class="space-y-1 text-sm" data-test="case-tags">
          <p class="text-muted">{{ LIST_TEXT.tags }}</p>
          <p
            v-for="side in tags.filter(entry => entry.tags.length)"
            :key="side.name"
            class="flex flex-wrap items-center gap-1.5"
          >
            <span class="mr-1 font-medium">{{ side.name }}</span>
            <UBadge v-for="tag in side.tags" :key="tag" color="neutral" variant="subtle" size="sm">{{ tag }}</UBadge>
          </p>
        </div>
        <div v-if="versions.length" class="space-y-1 text-sm" data-test="case-versions">
          <p class="text-muted">{{ LIST_TEXT.versions }}</p>
          <div class="flex flex-wrap gap-2">
            <UBadge
              v-for="entry in versions"
              :key="entry.seed ?? 'once'"
              :color="entry.verdict.color"
              :variant="entry.current ? 'solid' : 'subtle'"
              :icon="entry.verdict.icon"
              :data-test="`case-version-${entry.seed}`"
              >{{ entry.label }}</UBadge
            >
          </div>
        </div>
        <UCollapsible v-if="preview.read" class="space-y-3" data-test="case-technical">
          <UButton variant="ghost" color="neutral" trailing-icon="i-lucide-chevron-down" class="-ml-2">{{
            LIST_TEXT.technical
          }}</UButton>
          <template #content>
            <CheckTable :read="preview.read" :sides="preview.sides" />
          </template>
        </UCollapsible>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <div class="flex gap-2">
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-lucide-chevron-left"
            :disabled="!neighbours.previous"
            data-test="case-previous"
            @click="neighbours.previous && $emit('item', neighbours.previous)"
            >{{ LIST_TEXT.previous }}</UButton
          >
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            trailing-icon="i-lucide-chevron-right"
            :disabled="!neighbours.next"
            data-test="case-next"
            @click="neighbours.next && $emit('item', neighbours.next)"
            >{{ LIST_TEXT.next }}</UButton
          >
        </div>
        <UButton size="sm" trailing-icon="i-lucide-arrow-right" data-test="case-open" @click="onOpen">{{
          LIST_TEXT.open
        }}</UButton>
      </div>
    </template>
  </USlideover>
</template>

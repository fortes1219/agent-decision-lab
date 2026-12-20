<script setup lang="ts">
import type { ResultVersion } from '@/composables/useResultVersion';
import { VERSION_TEXT } from '../constants';

/**
 * The top bar's right side (spec section 3): the model and the result version. The commit's full
 * value, its link and the test set's SHA-256 are technical details, behind the version button.
 */
defineProps<{
  version: ResultVersion;
  /** In the top bar: one line, and the model's name only where the bar has room for it. */
  inBar?: boolean;
}>();
</script>

<template>
  <div
    class="flex items-center gap-2 text-sm"
    :class="inBar ? 'flex-nowrap whitespace-nowrap' : 'flex-wrap'"
    data-test="result-version"
  >
    <span
      v-if="version.model"
      :class="['font-mono text-muted', inBar && 'hidden xl:inline']"
      data-test="result-model"
      >{{ version.model }}</span
    >
    <UPopover>
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        trailing-icon="i-lucide-chevron-down"
        data-test="result-version-toggle"
        >{{ VERSION_TEXT.version }} <span class="font-mono">{{ version.shortCommit }}</span></UButton
      >
      <template #content>
        <dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-3 text-xs" data-test="result-version-detail">
          <dt class="text-muted">{{ VERSION_TEXT.commit }}</dt>
          <dd>
            <ULink :to="version.commitUrl" target="_blank" class="font-mono break-all" data-test="result-commit">{{
              version.commit
            }}</ULink>
          </dd>
          <dt class="text-muted">{{ VERSION_TEXT.testSha256 }}</dt>
          <dd class="font-mono break-all" data-test="result-test-sha256">
            {{ version.testSha256 ?? VERSION_TEXT.notRecorded }}
          </dd>
        </dl>
      </template>
    </UPopover>
    <UBadge v-if="version.uncommitted" color="warning" variant="subtle" data-test="result-uncommitted">{{
      VERSION_TEXT.uncommitted
    }}</UBadge>
  </div>
</template>

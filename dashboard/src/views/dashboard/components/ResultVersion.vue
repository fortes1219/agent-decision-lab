<script setup lang="ts">
import type { ResultVersion } from '../composables/useResultVersion';

defineProps<{ version: ResultVersion }>();
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 text-sm" data-test="result-version">
    <UTooltip :text="version.commit">
      <UButton
        :to="version.commitUrl"
        target="_blank"
        color="neutral"
        variant="ghost"
        size="sm"
        icon="i-lucide-github"
        class="font-mono"
        data-test="result-commit"
      >
        結果版本 {{ version.shortCommit }}
      </UButton>
    </UTooltip>
    <UBadge v-if="version.uncommitted" color="warning" variant="subtle" data-test="result-uncommitted">
      匯出時有未提交的變更
    </UBadge>
    <UTooltip v-if="version.testSha256" :text="version.testSha256">
      <span class="font-mono text-muted" data-test="result-test-sha256"
        >測試集 SHA-256 {{ version.shortTestSha256 }}</span
      >
    </UTooltip>
    <span v-else class="text-muted" data-test="result-test-sha256">測試集 SHA-256 未記錄</span>
  </div>
</template>

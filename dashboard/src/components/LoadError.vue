<script setup lang="ts">
import { LOAD_ERROR_LABELS } from '@/constants';
import type { AppError } from '@/service/error';

/** Why a file could not be shown; the section shows this instead of any number. */
defineProps<{ error: AppError }>();
</script>

<template>
  <UAlert
    color="error"
    variant="subtle"
    icon="i-lucide-circle-alert"
    :title="LOAD_ERROR_LABELS[error.source]"
    data-test="load-error"
  />
</template>

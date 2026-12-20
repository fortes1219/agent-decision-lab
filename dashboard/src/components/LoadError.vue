<script setup lang="ts">
import { computed } from 'vue';
import { LOAD_ERROR_LABELS, RETRY_LABEL } from '@/constants';
import type { AppError } from '@/service/error';

/** Why a file could not be shown; the section shows this instead of any number, with a retry when asked. */
const props = defineProps<{ error: AppError; retryable?: boolean }>();
const emit = defineEmits<{ retry: [] }>();

const actions = computed(() => (props.retryable ? [{ label: RETRY_LABEL, onClick: () => emit('retry') }] : undefined));
</script>

<template>
  <UAlert
    color="error"
    variant="subtle"
    icon="i-lucide-circle-alert"
    :title="LOAD_ERROR_LABELS[error.source]"
    :actions="actions"
    data-test="load-error"
  />
</template>

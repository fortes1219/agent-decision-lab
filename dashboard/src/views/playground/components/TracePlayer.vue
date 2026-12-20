<script setup lang="ts">
import { computed } from 'vue';
import { formatCount } from '@/format';
import { useTracePlayer } from '../composables/useTracePlayer';
import { PLAYER_LAYOUT, PLAYGROUND_TEXT, TIMELINE_ROW } from '../constants';

/** The recorded agent runs (spec 4.8): pick one, step through its events on one timeline. */
const { error, entries, traceId, view, step, last, playing, choose, go, prev, next, toggle } = useTracePlayer();

const tabs = computed(() => entries.value.map(entry => ({ label: entry.title, value: entry.trace_id })));
const current = computed(() => view.value?.events[step.value]);
const onTab = (value: string | number) => choose(String(value));
</script>

<template>
  <div class="space-y-4" data-test="trace-player">
    <p class="text-sm">{{ PLAYGROUND_TEXT.traceNote }}</p>
    <p v-if="error" class="text-sm text-error">{{ error.message }}</p>
    <p v-else-if="!entries.length" class="text-sm text-muted" data-test="no-traces">{{ PLAYGROUND_TEXT.noTraces }}</p>
    <template v-else>
      <UTabs
        :model-value="traceId"
        :items="tabs"
        :content="false"
        size="sm"
        class="w-fit max-w-full"
        data-test="trace-tabs"
        @update:model-value="onTab"
      />
      <template v-if="view">
        <div class="flex flex-wrap gap-2 text-xs" data-test="trace-labels">
          <UBadge color="warning" variant="subtle">{{ PLAYGROUND_TEXT.stub }}</UBadge>
          <span class="text-muted">{{ PLAYGROUND_TEXT.stubNote }}</span>
          <template v-if="view.labels.errors.length">
            <UBadge color="warning" variant="subtle">{{ PLAYGROUND_TEXT.errors }}</UBadge>
            <span class="text-muted">{{ view.labels.errors.join('；') }}</span>
          </template>
          <template v-if="view.labels.delays.length">
            <UBadge color="warning" variant="subtle">{{ PLAYGROUND_TEXT.delays }}</UBadge>
            <span class="text-muted">{{ view.labels.delays.join('；') }} · {{ PLAYGROUND_TEXT.delaysNote }}</span>
          </template>
        </div>
        <div class="space-y-1 text-sm">
          <p>
            <span class="text-muted">{{ PLAYGROUND_TEXT.question }}：</span>{{ view.labels.question }}
          </p>
          <p v-if="view.labels.supplements.length">
            <span class="text-muted">{{ PLAYGROUND_TEXT.supplements }}：</span>{{ view.labels.supplements.join(' / ') }}
          </p>
          <p class="text-xs text-muted">
            {{ PLAYGROUND_TEXT.model }}：{{ view.labels.model }} · {{ view.labels.tried }}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <UButton size="sm" variant="soft" icon="i-lucide-chevron-left" :disabled="step === 0" @click="prev">{{
            PLAYGROUND_TEXT.prev
          }}</UButton>
          <UButton
            size="sm"
            :icon="playing ? 'i-lucide-pause' : 'i-lucide-play'"
            data-test="trace-play"
            @click="toggle"
            >{{ playing ? PLAYGROUND_TEXT.pause : PLAYGROUND_TEXT.play }}</UButton
          >
          <UButton
            size="sm"
            variant="soft"
            trailing-icon="i-lucide-chevron-right"
            :disabled="step === last"
            @click="next"
            >{{ PLAYGROUND_TEXT.next }}</UButton
          >
          <span class="text-sm text-muted" aria-live="polite" data-test="trace-step">{{
            PLAYGROUND_TEXT.step(formatCount(step + 1), formatCount(last + 1))
          }}</span>
        </div>
        <div :class="PLAYER_LAYOUT">
          <ol class="space-y-1" data-test="trace-events">
            <li v-for="(event, place) in view.events" :key="event.seq">
              <UButton
                :variant="place === step ? 'soft' : 'ghost'"
                :color="place === step ? 'primary' : 'neutral'"
                block
                class="justify-start"
                :aria-current="place === step ? 'step' : undefined"
                @click="go(place)"
              >
                <span :class="TIMELINE_ROW" class="w-full text-left">
                  <span class="truncate">{{ event.name }}</span>
                  <span class="relative h-3 rounded bg-elevated">
                    <span
                      class="absolute inset-y-0 min-w-0.5 rounded bg-primary"
                      :style="{ left: event.bar.left, width: event.bar.width }"
                    />
                  </span>
                </span>
              </UButton>
            </li>
          </ol>
          <div v-if="current" class="space-y-2 rounded-lg border border-default p-3" data-test="trace-event">
            <p class="text-sm font-medium">{{ PLAYGROUND_TEXT.event }}：{{ current.name }}</p>
            <p class="text-xs text-muted">{{ current.span }}</p>
            <p class="font-mono text-xs whitespace-pre-wrap break-all">{{ current.data }}</p>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

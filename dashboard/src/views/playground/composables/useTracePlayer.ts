import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useManifestQuery } from '@/queries/use-manifest-query';
import { useTraceQuery } from '@/queries/use-trace-query';
import { PLAY_STEP_MS } from '../constants';
import { traceViewOf } from './trace';

/**
 * The recorded runs' player (spec 4.8): the manifest lists the runs, one is read once chosen. It
 * opens paused on the first step with every event shown; playing moves one step at a time and
 * stops at the last.
 */
export function useTracePlayer() {
  const manifest = useManifestQuery();
  const chosen = ref<string>();
  const entries = computed(() => manifest.data.value?.traces ?? []);
  const traceId = computed(() => chosen.value ?? entries.value[0]?.trace_id);
  const trace = useTraceQuery(traceId);
  const view = computed(() => trace.data.value && traceViewOf(trace.data.value));

  const step = ref(0);
  const playing = ref(false);
  const last = computed(() => Math.max(view.value ? view.value.events.length - 1 : 0, 0));
  let timer: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    playing.value = false;
  };
  const go = (to: number) => {
    step.value = Math.min(Math.max(to, 0), last.value);
  };
  const advance = () => (step.value < last.value ? go(step.value + 1) : stop());

  watch(traceId, () => {
    stop();
    step.value = 0;
  });
  onBeforeUnmount(stop);

  return {
    error: computed(() => manifest.error.value ?? trace.error.value),
    entries,
    traceId,
    view,
    step,
    last,
    playing,
    choose: (id: string) => (chosen.value = id),
    go,
    prev: () => go(step.value - 1),
    next: () => go(step.value + 1),
    toggle: () => {
      if (playing.value) {
        return stop();
      }
      playing.value = true;
      timer = setInterval(advance, PLAY_STEP_MS);
    }
  };
}

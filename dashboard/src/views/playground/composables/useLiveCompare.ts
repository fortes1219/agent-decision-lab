import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref } from 'vue';
import { liveKeys } from '@/queries/keys';
import { useSessionQuery } from '@/queries/use-session-query';
import { sendRound, type Line, type Round } from '@/service/api/live';
import type { ModelId } from '@/service/schema/live';
import { SIDE_ORDER, SUPPLEMENT_JOINER } from '../constants';
import { question } from './handoff';
import {
  availabilityOf,
  blankSide,
  comparisonOf,
  isOpen,
  missingOf,
  noticeOf,
  refusalOf,
  stoppedStep,
  type RoundSides,
  type SideState
} from './live';

/**
 * The live comparison (spec 4.8): one question to both sides, each side updated the moment its line
 * arrives. A side that asks for more gets the supplement; when both ask, one supplement goes to
 * both. A failed side is retried alone. Every round counts once, so nothing is sent again by itself.
 */
export function useLiveCompare() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const availability = computed(() => availabilityOf(session.isError.value, session.data.value));
  const ready = computed(() => (session.data.value?.state === 'ready' ? session.data.value : undefined));

  const supplement = ref('');
  const notice = ref<string>();
  const counted = ref<number | null>();
  const sides = reactive<Record<ModelId, SideState>>({ base: blankSide(), ft: blankSide() });
  let controller: AbortController | undefined;

  const apply = (line: Line) => {
    if (line.type === 'accepted') {
      counted.value = line.remaining;
      return;
    }
    sides[line.model].step = line;
  };

  const mutation = useMutation({
    mutationFn: (round: Round) => {
      controller = new AbortController();
      return sendRound(round, apply, controller.signal);
    }
  });

  /** A round turned away before it was counted puts its sides back; a round cut off stops its open sides. */
  const fail = (error: unknown, entries: RoundSides, before: Record<ModelId, SideState>) => {
    const refusal = refusalOf(error);
    const aborted = Boolean(controller?.signal.aborted);
    notice.value = noticeOf(refusal, aborted);
    if (refusal?.session) {
      void queryClient.invalidateQueries({ queryKey: liveKeys.session() });
    }
    const stop = (id: ModelId): SideState =>
      refusal ? before[id] : { conversation: sides[id].conversation, step: stoppedStep(id, aborted) };
    entries.filter(([id]) => isOpen(sides[id].step)).forEach(([id]) => (sides[id] = stop(id)));
  };

  const send = (entries: RoundSides) => {
    const before = { base: { ...sides.base }, ft: { ...sides.ft } };
    notice.value = undefined;
    entries.forEach(([id, prompt]) => (sides[id] = { conversation: prompt, step: { type: 'queued', model: id } }));
    const round = { sides: entries.map(([model, prompt]) => ({ model, prompt })) };
    mutation.mutate(round, { onError: error => fail(error, entries, before) });
  };

  const asking = computed(() => SIDE_ORDER.filter(id => missingOf(sides[id])));

  return {
    availability,
    ready,
    question,
    supplement,
    notice,
    sides,
    asking,
    busy: mutation.isPending,
    remaining: computed(() => (counted.value === undefined ? ready.value?.remaining : counted.value)),
    comparison: computed(() => comparisonOf(sides.base, sides.ft)),
    ask: () => send(SIDE_ORDER.map(id => [id, question.value.trim()])),
    answer: () => {
      send(asking.value.map(id => [id, `${sides[id].conversation}${SUPPLEMENT_JOINER}${supplement.value.trim()}`]));
      supplement.value = '';
    },
    retry: (id: ModelId) => send([[id, sides[id].conversation]]),
    cancel: () => controller?.abort()
  };
}

import { formatCount } from '@/format';
import type { Trace } from '@/service/api/data';
import { EVENT_LABELS, JSON_INDENT, PERCENT, PLAYGROUND_TEXT } from '../constants';

type TraceEvent = Trace['events'][number];

/** An event's name in the timeline: its kind, node, branch and attempt. */
const nameOf = (event: TraceEvent) =>
  [
    EVENT_LABELS[event.type],
    event.node,
    event.branch ?? '',
    event.attempt === null ? '' : PLAYGROUND_TEXT.attempt(formatCount(event.attempt))
  ]
    .filter(Boolean)
    .join(' · ');

/** Where an event sits on the run's timeline, as percentages of the whole run. */
const barOf = (event: TraceEvent, start: number, span: number) => ({
  left: `${((event.start_ms - start) / span) * PERCENT}%`,
  width: `${(Math.max(event.end_ms - event.start_ms, 0) / span) * PERCENT}%`
});

/** The question this run answered: the first decision's, not every question tried before it. */
const questionOf = (trace: Trace) => String(trace.events.find(event => event.type === 'decision')?.data.question ?? '');

/** How the run was recorded: the model and what about the tools was arranged (spec 4.8). */
const labelsOf = (trace: Trace) => ({
  model: `${trace.recording.model} · ${trace.recording.backend} · ${formatCount(trace.recording.threads)} 執行緒`,
  tried: PLAYGROUND_TEXT.tried(formatCount(trace.recording.questions_tried)),
  errors: Object.entries(trace.recording.tool_errors).map(([tool, errors]) => `${tool}：${errors.join('、')}`),
  delays: Object.entries(trace.recording.tool_delays_s).map(
    ([tool, seconds]) => `${tool}：${PLAYGROUND_TEXT.seconds(String(seconds))}`
  ),
  question: questionOf(trace),
  supplements: trace.recording.supplements
});

/** A recorded run as the player shows it: every event on one timeline, and how it was recorded. */
export function traceViewOf(trace: Trace) {
  const start = Math.min(...trace.events.map(event => event.start_ms));
  const end = Math.max(...trace.events.map(event => event.end_ms));
  const span = Math.max(end - start, 1);
  return {
    labels: labelsOf(trace),
    events: trace.events.map(event => ({
      seq: event.seq,
      name: nameOf(event),
      span: PLAYGROUND_TEXT.span(formatCount(event.start_ms), formatCount(event.end_ms)),
      bar: barOf(event, start, span),
      data: JSON.stringify(event.data, null, JSON_INDENT)
    }))
  };
}
export type TraceView = ReturnType<typeof traceViewOf>;

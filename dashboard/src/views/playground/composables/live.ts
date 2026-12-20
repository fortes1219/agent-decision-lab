import type { Call } from '@/service/api/data';
import type { Line, Session } from '@/service/api/live';
import { RawDecisionSchema, type ModelId } from '@/service/schema/live';
import { isAppError } from '@/service/error';
import { ROUND_FAILED, ROUND_NOTICES, type Availability, type Unavailable } from '../constants';

/** One side's last step: nothing sent yet, a line from the gateway, or stopped by the reader. */
export type SideLine = Exclude<Line, { type: 'accepted' }>;
export type SideStep = SideLine | { type: 'idle' } | { type: 'cancelled' };

/** One side: the conversation it was sent, and where it is. */
export interface SideState {
  conversation: string;
  step: SideStep;
}

export const blankSide = (): SideState => ({ conversation: '', step: { type: 'idle' } });

/** The rules for a state the live comparison cannot be used in, checked in order. */
const UNAVAILABLE: [(failed: boolean, session?: Session) => boolean, Unavailable][] = [
  [failed => failed, 'offline'],
  [(_, session) => session === undefined, 'checking'],
  [(_, session) => session?.state === 'ready' && !session.online, 'offline']
];

/** Where the live comparison stands, from the session query: a failed query means no gateway. */
export const availabilityOf = (failed: boolean, session?: Session): Availability =>
  UNAVAILABLE.find(([applies]) => applies(failed, session))?.[1] ?? session?.state ?? 'checking';

/** A raw output read as calls with every argument named, or undefined when it is not a decision. */
function callsOf(raw: string): Call[] | undefined {
  const parsed = RawDecisionSchema.safeParse(JSON.parse(raw));
  return parsed.data?.tool_calls.map(call => ({
    action: call.action,
    company: call.company ?? null,
    field: call.field ?? null,
    doc_type: call.doc_type ?? null,
    missing: call.missing ?? null
  }));
}

/** A side's calls once it is done; undefined before that or when the output is not a decision. */
export const doneCallsOf = (step: SideStep) => (step.type === 'done' ? safeCallsOf(step.raw) : undefined);

/** Like callsOf, but text that is not JSON at all is a format error too. */
function safeCallsOf(raw: string) {
  try {
    return callsOf(raw);
  } catch {
    return undefined;
  }
}

/** What a side asks the reader for when it decided to clarify. */
export const missingOf = (side: SideState) => doneCallsOf(side.step)?.find(call => call.action === 'clarify')?.missing;

/** A decision written so two sides can be compared regardless of call order. */
const decisionKey = (calls: Call[] | undefined) =>
  JSON.stringify((calls ?? []).map(call => JSON.stringify(call)).sort());

type Comparison = 'differ' | 'same' | 'different' | undefined;
const sameDecision = (left: SideState, right: SideState) =>
  decisionKey(doneCallsOf(left.step)) === decisionKey(doneCallsOf(right.step));

/** The rules for comparing two sides, checked in order: only the same conversation is compared (spec 4.8). */
const COMPARISONS: [(left: SideState, right: SideState) => boolean, Comparison][] = [
  [(left, right) => !left.conversation || !right.conversation, undefined],
  [(left, right) => left.conversation !== right.conversation, 'differ'],
  [(left, right) => left.step.type !== 'done' || right.step.type !== 'done', undefined],
  [sameDecision, 'same'],
  [() => true, 'different']
];

export const comparisonOf = (left: SideState, right: SideState): Comparison =>
  COMPARISONS.find(([applies]) => applies(left, right))?.[1];

/** The sides a round reaches and the conversation each is sent. */
export type RoundSides = [ModelId, string][];

/** Whether a side is still waiting for its result. */
export const isOpen = (step: SideStep) => step.type === 'queued' || step.type === 'started';

/** Why the gateway turned a round away, by its status; undefined for any other failure. */
export const refusalOf = (error: unknown) =>
  isAppError(error) && error.status !== undefined ? ROUND_NOTICES[error.status] : undefined;

/** The sentence under the question: a refusal's, nothing after a cancel, else that the round failed. */
export const noticeOf = (refusal: ReturnType<typeof refusalOf>, aborted: boolean) =>
  refusal?.text ?? (aborted ? undefined : ROUND_FAILED);

/** A side cut off mid-round: cancelled by the reader, or the connection to the gateway was lost. */
export const stoppedStep = (model: ModelId, aborted: boolean): SideStep =>
  aborted ? { type: 'cancelled' } : { type: 'failed', model, reason: 'offline' };

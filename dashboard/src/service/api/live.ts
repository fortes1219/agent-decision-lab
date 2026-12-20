import { contract } from '@/service/contract';
import { urlOf } from '@/service/api/data';
import { parseContract, parseInput } from '@/service/error';
import { request, requestStream } from '@/service/request';
import { LineSchema, RoundSchema, SessionSchema, type Line, type Round, type Session } from '@/service/schema/live';

export type { Line, Round, Session };

/** The reader's standing with the gateway; without a gateway the request fails, which means offline. */
export async function getSession(signal?: AbortSignal): Promise<Session> {
  const data = await request<unknown>({ url: urlOf(contract.session, {}), method: 'GET', signal });
  return parseContract(SessionSchema, data);
}

/** Splits the text read so far into whole lines and the unfinished rest. */
function linesOf(text: string) {
  const parts = text.split('\n');
  return { whole: parts.slice(0, -1).filter(Boolean), rest: parts.at(-1) ?? '' };
}

/**
 * Sends one round and hands over each NDJSON line as it arrives, checked against the contract;
 * resolves when the gateway closes the stream. A round the gateway turns away rejects with its status.
 */
export async function sendRound(round: Round, onLine: (line: Line) => void, signal?: AbortSignal): Promise<void> {
  const data = parseInput(RoundSchema, round);
  const body = await requestStream({ url: urlOf(contract.decide, {}), method: 'POST', data, signal });
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    const split = linesOf(rest + decoder.decode(chunk.value, { stream: true }));
    rest = split.rest;
    split.whole.forEach(text => onLine(parseContract(LineSchema, JSON.parse(text))));
  }
}

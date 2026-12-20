import { z } from 'zod';
import { BehaviorSchema, EventTypeSchema, ScalarSchema } from '@/service/schema/common';

export const TraceEventSchema = z
  .object({
    seq: z.number().int(),
    type: EventTypeSchema,
    node: z.string(),
    branch: z.string().nullable(),
    attempt: z.number().int().nullable(),
    start_ms: z.number(),
    end_ms: z.number(),
    data: z.record(z.string(), z.union([ScalarSchema, z.unknown().array(), z.record(z.string(), z.unknown())]))
  })
  .strict();

/** How the trace was recorded: model, backend, the tool stand-ins' errors and delays, questions tried. */
export const RecordingSchema = z
  .object({
    trace_id: z.string(),
    title: z.string(),
    behavior: BehaviorSchema,
    commit: z.string(),
    model: z.string(),
    model_sha256: z.string(),
    backend: z.string(),
    threads: z.number().int(),
    tool_errors: z.record(z.string(), z.string().array()),
    tool_delays_s: z.record(z.string(), z.number()),
    questions_tried: z.number().int(),
    questions: z.string().array(),
    supplements: z.string().array()
  })
  .strict();

/** Which recorded trace to read, by the id the manifest lists. */
export const TraceInputSchema = z.object({ trace: z.string().regex(/^[\w-]+$/) }).strict();

/** `traces/{trace_id}.json`: one recorded agent run, events written while it ran. */
export const TraceSchema = z
  .object({
    recording: RecordingSchema,
    events: TraceEventSchema.array()
  })
  .strict();

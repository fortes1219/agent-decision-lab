import { z } from 'zod';
import { ActionSchema, MissingInfoSchema } from '@/service/schema/common';

/** The two sides of the live comparison: the base model on the left, the retrained one on the right. */
export const ModelIdSchema = z.enum(['base', 'ft']);
export type ModelId = z.infer<typeof ModelIdSchema>;

/** Why the gateway will not take this reader's rounds. */
export const RefusedStateSchema = z.enum(['none', 'invalid', 'revoked', 'expired', 'sessions_full']);

/** `GET /api/session`: ready with what is left today (`null`: no limit), or why not. */
export const SessionSchema = z.union([
  z
    .object({
      state: z.literal('ready'),
      remaining: z.number().int().nullable(),
      online: z.boolean(),
      models: z.object({ id: ModelIdSchema, label: z.string() }).strict().array(),
      max_input_chars: z.number().int()
    })
    .strict(),
  z.object({ state: RefusedStateSchema }).strict()
]);
export type Session = z.infer<typeof SessionSchema>;

/** `POST /api/decide`: one round, the same or each side's own conversation. */
export const RoundSchema = z
  .object({
    sides: z
      .object({ model: ModelIdSchema, prompt: z.string().min(1) })
      .strict()
      .array()
      .min(1)
      .max(ModelIdSchema.options.length)
  })
  .strict();
export type Round = z.infer<typeof RoundSchema>;

export const FailureSchema = z.enum(['timeout', 'offline', 'upstream']);
export type Failure = z.infer<typeof FailureSchema>;

/** One NDJSON line of a round: accepted first, then each side's queued, started, done or failed. */
export const LineSchema = z.union([
  z.object({ type: z.literal('accepted'), remaining: z.number().int().nullable() }).strict(),
  z.object({ type: z.literal('queued'), model: ModelIdSchema }).strict(),
  z.object({ type: z.literal('started'), model: ModelIdSchema, queued_ms: z.number() }).strict(),
  z
    .object({
      type: z.literal('done'),
      model: ModelIdSchema,
      raw: z.string(),
      input_tokens: z.number().int().nullable(),
      output_tokens: z.number().int().nullable(),
      /** The output stopped at the token limit, so its JSON may be unfinished. */
      truncated: z.boolean(),
      queued_ms: z.number(),
      infer_ms: z.number()
    })
    .strict(),
  z.object({ type: z.literal('failed'), model: ModelIdSchema, reason: FailureSchema }).strict()
]);
export type Line = z.infer<typeof LineSchema>;

/** A model's raw output read as a decision, as the decoding schema writes it. */
export const RawDecisionSchema = z
  .object({
    tool_calls: z
      .object({
        action: ActionSchema,
        company: z.string().nullable().optional(),
        field: z.string().optional(),
        doc_type: z.string().optional(),
        missing: MissingInfoSchema.array().optional()
      })
      .strict()
      .array()
      .min(1)
  })
  .strict();

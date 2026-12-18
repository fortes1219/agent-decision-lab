import { z } from 'zod';
import { CountSchema, SourceSchema, SplitSchema } from '@/service/schema/common';

export const TrainingMemorySchema = z
  .object({
    run: z.string(),
    gpu: z.string(),
    peak_vram_bytes: z.number().int(),
    source: SourceSchema
  })
  .strict();

export const SpeedModelSchema = z
  .object({
    gguf: z.string(),
    gguf_sha256: z.string(),
    gguf_bytes: z.number().int(),
    requests: z.number().int(),
    first_latency_s: z.number(),
    median_latency_s: z.number(),
    p95_latency_s: z.number(),
    output_tokens_per_s: z.number(),
    prompt_tokens_per_s: z.number(),
    peak_memory_bytes: CountSchema,
    source: SourceSchema
  })
  .strict();

export const SpeedSchema = z
  .object({
    cpu: z.string(),
    threads: z.number().int(),
    parallel: z.number().int(),
    requests: z.number().int(),
    llama_cpp: z.string(),
    first_in_percentiles: z.enum(['included', 'excluded', 'unknown']),
    models: SpeedModelSchema.array()
  })
  .strict();

export const BatchSchema = z
  .object({
    run: z.string(),
    gguf: z.string(),
    gguf_bytes: z.number().int(),
    threads: z.number().int(),
    split: SplitSchema,
    count: z.number().int(),
    seconds: z.number(),
    exact: z.number().int(),
    source: SourceSchema
  })
  .strict();

/** `resources.json`: training memory, single-request speed on CPU and whole-split batch times. */
export const ResourcesSchema = z
  .object({
    training: TrainingMemorySchema.array(),
    speed: SpeedSchema,
    batch: BatchSchema.array()
  })
  .strict();

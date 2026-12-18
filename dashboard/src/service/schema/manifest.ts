import { z } from 'zod';
import { BehaviorSchema, FileHashSchema, SplitSchema } from '@/service/schema/common';

/** The version of the exported files this page reads; a file of another version is a contract error. */
const SCHEMA_VERSION = 1;

export const DatasetVersionSchema = z
  .object({
    split: SplitSchema,
    file: z.string(),
    sha256: z.string(),
    count: z.number().int()
  })
  .strict();

export const TraceEntrySchema = z
  .object({
    trace_id: z.string(),
    title: z.string(),
    behavior: BehaviorSchema,
    path: z.string()
  })
  .strict();

/** `manifest.json`: what the export was built from and what it wrote. */
export const ManifestSchema = z
  .object({
    schema_version: z.literal(SCHEMA_VERSION),
    exporter_commit: z.string(),
    uncommitted_changes: z.boolean(),
    repository: z.string(),
    datasets: DatasetVersionSchema.array(),
    sources: FileHashSchema.array(),
    outputs: FileHashSchema.array(),
    traces: TraceEntrySchema.array()
  })
  .strict();

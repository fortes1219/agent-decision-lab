import { z } from 'zod';
import { MetricSchema, SplitSchema, StatusSchema, VerdictSchema } from '@/service/schema/common';

/** How a referenced value is written on screen. */
export const FormatSchema = z.enum(['percent', 'pp', 'count', 'mib', 'seconds', 'text', 'range']);
export type Format = z.infer<typeof FormatSchema>;

export const TextSegmentSchema = z.object({ text: z.string() }).strict();

/** A number in a finding: the exported field it was read from, its value and its format. */
export const RefSegmentSchema = z
  .object({
    ref: z.string(),
    format: FormatSchema,
    value: z.union([z.number(), z.string(), z.number().array()])
  })
  .strict();

export const SegmentSchema = z.union([TextSegmentSchema, RefSegmentSchema]);

export const SectionSchema = z.enum([
  'overview',
  'grid',
  'confusion',
  'training',
  'ablation',
  'resources',
  'cases',
  'playground',
  'config'
]);
export type Section = z.infer<typeof SectionSchema>;

/** Where a finding's evidence is: the section, and the selection that shows it. */
export const EvidenceSchema = z
  .object({
    section: SectionSchema,
    comparison: z.string().nullable(),
    metric: MetricSchema.nullable(),
    split: SplitSchema.nullable(),
    status: StatusSchema.nullable(),
    subset: z.string().nullable(),
    all_seeds_regressed: z.boolean()
  })
  .strict();

export const FindingSchema = z
  .object({
    id: z.string(),
    kind: z.enum(['headline', 'risk', 'finding', 'limitation', 'case_entry']),
    title: SegmentSchema.array(),
    body: SegmentSchema.array(),
    evidence: EvidenceSchema.nullable(),
    direction: VerdictSchema.nullable()
  })
  .strict();

/** `findings.json`: the summary's text, every number in it a reference into the other files. */
export const FindingsSchema = z.object({ findings: FindingSchema.array() }).strict();

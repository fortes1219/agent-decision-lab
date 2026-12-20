import { z } from 'zod';
import { MetricSchema, SplitSchema, StatusSchema, VerdictSchema } from '@/service/schema/common';

/** How a referenced number is written on screen. */
export const NumberFormatSchema = z.enum(['percent', 'pp', 'count', 'mib', 'seconds']);
export type NumberFormat = z.infer<typeof NumberFormatSchema>;

export const FormatSchema = z.enum([...NumberFormatSchema.options, 'text', 'range']);
export type Format = z.infer<typeof FormatSchema>;

export const TextSegmentSchema = z.object({ text: z.string() }).strict();

/** A value in a finding: the exported field it was read from, and the value in the form its format takes. */
export const NumberRefSchema = z.object({ ref: z.string(), format: NumberFormatSchema, value: z.number() }).strict();
export const TextRefSchema = z.object({ ref: z.string(), format: z.literal('text'), value: z.string() }).strict();
/** The smallest and largest of the referenced values, such as a count over seeds. */
export const RangeRefSchema = z
  .object({ ref: z.string(), format: z.literal('range'), value: z.tuple([z.number(), z.number()]) })
  .strict();

export const RefSegmentSchema = z.discriminatedUnion('format', [NumberRefSchema, TextRefSchema, RangeRefSchema]);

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

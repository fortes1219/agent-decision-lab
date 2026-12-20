import type { AnyContractProcedure, InferContractRouterInputs, InferContractRouterOutputs } from '@orpc/contract';
import type { z, ZodType } from 'zod';
import { contract } from '@/service/contract';
import { parseContract, parseInput, type AppError } from '@/service/error';
import { request } from '@/service/request';
import { CaseDetailInputSchema, CaseDetailSchema, CaseIndexSchema } from '@/service/schema/cases';
import { ConfusionSchema } from '@/service/schema/confusion';
import { TrainingExamplesSchema } from '@/service/schema/examples';
import { ExperimentsSchema, FormatErrorsFileSchema } from '@/service/schema/experiments';
import { FindingsSchema, type RefSegmentSchema } from '@/service/schema/findings';
import { GuideSchema } from '@/service/schema/guide';
import { ManifestSchema } from '@/service/schema/manifest';
import { ResourcesSchema } from '@/service/schema/resources';
import { RunsSchema } from '@/service/schema/runs';
import { TraceInputSchema, TraceSchema } from '@/service/schema/traces';
import { TrainingSchema } from '@/service/schema/training';

type Outputs = InferContractRouterOutputs<typeof contract>;
type Inputs = InferContractRouterInputs<typeof contract>;

export type Manifest = Outputs['manifest'];
export type Findings = Outputs['findings'];
export type Experiments = Outputs['experiments'];
export type FormatErrorsFile = Outputs['formatErrors'];
export type Confusion = Outputs['confusion'];
export type Training = Outputs['training'];
export type Resources = Outputs['resources'];
export type Runs = Outputs['runs'];
export type TrainingExamples = Outputs['trainingExamples'];
export type TrainingExample = TrainingExamples['items'][number];
export type Guide = Outputs['guide'];
export type Version = Guide['versions'][number];
export type Shortcut = Guide['shortcuts'][number];
export type CaseIndex = Outputs['caseIndex'];
export type CaseDetail = Outputs['caseDetail'];
export type CaseDetailInput = Inputs['caseDetail'];
export type IndexItem = CaseIndex['items'][number];
export type ItemComparison = IndexItem['comparisons'][number];
export type RunDetail = CaseDetail['runs'][string];
export type PairDetail = RunDetail['pairs'][number];
export type Call = CaseDetail['gold'][number];
export type Trace = Outputs['trace'];
export type TraceInput = Inputs['trace'];

export type Finding = Findings['findings'][number];
export type Evidence = NonNullable<Finding['evidence']>;
export type Segment = Finding['title'][number];
export type RefSegment = z.infer<typeof RefSegmentSchema>;
export type Experiment = Experiments['experiments'][number];
export type Cell = Experiment['cells'][number];
export type CellMetric = Cell['metrics'][keyof Cell['metrics']];
export type RunValue = CellMetric['runs'][number];
export type Comparison = Experiments['comparisons'][number];
export type ComparisonMetric = Comparison['metrics'][number];
export type SeedCounts = Comparison['counts'][number];
export type Ablation = Experiments['ablations'][number];
export type FormatErrors = FormatErrorsFile['runs'][number];
export type RunRecord = Runs['runs'][number];

/** A route's path with its `{name}` parts filled in; every route in the contract names a path. */
export function urlOf(procedure: AnyContractProcedure, params: Record<string, string>): string {
  const template = procedure['~orpc'].route.path;
  if (template === undefined) {
    throw { source: 'contract', message: 'the route names no path' } satisfies AppError;
  }
  return template.replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(params[name] ?? ''));
}

async function read<T>(
  procedure: AnyContractProcedure,
  schema: ZodType<T>,
  signal?: AbortSignal,
  params: Record<string, string> = {}
): Promise<T> {
  const data = await request<unknown>({ url: urlOf(procedure, params), method: 'GET', signal });
  return parseContract(schema, data);
}

export const getManifest = (signal?: AbortSignal) => read(contract.manifest, ManifestSchema, signal);
export const getFindings = (signal?: AbortSignal) => read(contract.findings, FindingsSchema, signal);
export const getExperiments = (signal?: AbortSignal) => read(contract.experiments, ExperimentsSchema, signal);
export const getFormatErrors = (signal?: AbortSignal) => read(contract.formatErrors, FormatErrorsFileSchema, signal);
export const getConfusion = (signal?: AbortSignal) => read(contract.confusion, ConfusionSchema, signal);
export const getTraining = (signal?: AbortSignal) => read(contract.training, TrainingSchema, signal);
export const getResources = (signal?: AbortSignal) => read(contract.resources, ResourcesSchema, signal);
export const getRuns = (signal?: AbortSignal) => read(contract.runs, RunsSchema, signal);
export const getTrainingExamples = (signal?: AbortSignal) =>
  read(contract.trainingExamples, TrainingExamplesSchema, signal);
export const getGuide = (signal?: AbortSignal) => read(contract.guide, GuideSchema, signal);
export const getCaseIndex = (signal?: AbortSignal) => read(contract.caseIndex, CaseIndexSchema, signal);

/** One item's detail; the split and id are checked before anything is requested. */
export async function getCaseDetail(input: CaseDetailInput, signal?: AbortSignal): Promise<CaseDetail> {
  return read(contract.caseDetail, CaseDetailSchema, signal, parseInput(CaseDetailInputSchema, input));
}

/** One recorded trace, by the id the manifest lists. */
export async function getTrace(input: TraceInput, signal?: AbortSignal): Promise<Trace> {
  return read(contract.trace, TraceSchema, signal, parseInput(TraceInputSchema, input));
}

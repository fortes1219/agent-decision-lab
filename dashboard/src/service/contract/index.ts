import { oc } from '@orpc/contract';
import { CaseDetailInputSchema, CaseDetailSchema, CaseIndexSchema } from '@/service/schema/cases';
import { ConfusionSchema } from '@/service/schema/confusion';
import { TrainingExamplesSchema } from '@/service/schema/examples';
import { ExperimentsSchema, FormatErrorsFileSchema } from '@/service/schema/experiments';
import { FindingsSchema } from '@/service/schema/findings';
import { GuideSchema } from '@/service/schema/guide';
import { LineSchema, RoundSchema, SessionSchema } from '@/service/schema/live';
import { ManifestSchema } from '@/service/schema/manifest';
import { ResourcesSchema } from '@/service/schema/resources';
import { RunsSchema } from '@/service/schema/runs';
import { TraceInputSchema, TraceSchema } from '@/service/schema/traces';
import { TrainingSchema } from '@/service/schema/training';

/**
 * The exported files as GET routes, then the gateway's two routes (oRPC, types only: no oRPC client
 * calls them). The API module reads each route's path from here, and the schema tests match every
 * exported file to a route.
 */
export const contract = {
  manifest: oc.route({ method: 'GET', path: '/data/manifest.json' }).output(ManifestSchema),
  findings: oc.route({ method: 'GET', path: '/data/findings.json' }).output(FindingsSchema),
  experiments: oc.route({ method: 'GET', path: '/data/experiments.json' }).output(ExperimentsSchema),
  formatErrors: oc.route({ method: 'GET', path: '/data/format_errors.json' }).output(FormatErrorsFileSchema),
  confusion: oc.route({ method: 'GET', path: '/data/confusion.json' }).output(ConfusionSchema),
  training: oc.route({ method: 'GET', path: '/data/training.json' }).output(TrainingSchema),
  resources: oc.route({ method: 'GET', path: '/data/resources.json' }).output(ResourcesSchema),
  runs: oc.route({ method: 'GET', path: '/data/runs.json' }).output(RunsSchema),
  trainingExamples: oc.route({ method: 'GET', path: '/data/training-examples.json' }).output(TrainingExamplesSchema),
  guide: oc.route({ method: 'GET', path: '/data/guide.json' }).output(GuideSchema),
  caseIndex: oc.route({ method: 'GET', path: '/data/cases/index.json' }).output(CaseIndexSchema),
  caseDetail: oc
    .route({ method: 'GET', path: '/data/cases/{split}/{item}.json' })
    .input(CaseDetailInputSchema)
    .output(CaseDetailSchema),
  trace: oc.route({ method: 'GET', path: '/data/traces/{trace}.json' }).input(TraceInputSchema).output(TraceSchema),
  session: oc.route({ method: 'GET', path: '/api/session' }).output(SessionSchema),
  /** Answers with NDJSON: one line per step of each side. */
  decide: oc.route({ method: 'POST', path: '/api/decide' }).input(RoundSchema).output(LineSchema.array())
};

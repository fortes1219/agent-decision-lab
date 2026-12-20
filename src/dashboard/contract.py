"""The dashboard's data contract: one Pydantic model per exported JSON file.

The exporter builds these models and writes them; the frontend checks each file against its own Zod
schema, and its tests check the exported files against those schemas. A number the exporter could not
fill is an `Absent` with the reason, never zero.
"""

from typing import Annotated, Literal, get_args

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from src.agent.trace import Behavior, EventType

SCHEMA_VERSION = 1


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


MissingReason = Literal["not_measured", "not_recorded", "not_applicable"]


class Absent(Strict):
    """not_measured: never run. not_recorded: run, but the value was not kept. not_applicable: no denominator."""

    missing: MissingReason


Num = float | Absent
Count = int | Absent
Scalar = str | int | float | bool | None
Split = Literal["train", "validation", "test", "train_followup", "validation_followup", "test_followup"]
# Whether a person checked a split's items and labels: nobody yet, or the project's author alone.
HumanReview = Literal["not_reviewed", "author_reviewed"]
MetricName = Literal[
    "tool_call_set_exact_match",
    "action_accuracy",
    "argument_exact_match",
    "macro_f1",
    "clarify_recall",
    "false_tool_call_rate",
    "json_validity",
]
Direction = Literal["higher", "lower"]


def every_metric(table: dict) -> dict:
    """A table keyed by metric holds every metric, so the page can look any of them up."""
    missing = sorted(set(get_args(MetricName)) - table.keys())
    if missing:
        raise ValueError(f"no entry for {', '.join(missing)}")
    return table


Verdict = Literal["improved", "regressed", "unconfirmed", "not_applicable"]
Status = Literal["regressed", "improved", "both_right", "both_wrong"]
ErrorTag = Literal["format", "clarify_timing", "action", "company", "other_params", "missed", "extra"]
Action = Literal["market_data", "retrieve", "clarify", "out_of_scope"]
MatrixRow = Literal["market_data", "retrieve", "clarify", "out_of_scope", "extra"]
MatrixColumn = Literal["market_data", "retrieve", "clarify", "out_of_scope", "missed", "format_error"]
Kind = Literal["single", "multi", "clarify", "out_of_scope"]
PairRule = Literal["action_and_company", "action", "company", "position", "missed", "extra", "format_error"]


class Source(Strict):
    """Where a number comes from: shown when a value is focused or clicked."""

    file: str
    field: str
    run: str | None = None


# --- manifest.json ---------------------------------------------------------------------------------


class FileHash(Strict):
    path: str
    sha256: str


class DatasetVersion(Strict):
    split: Split
    file: str
    sha256: str
    count: int


class TraceEntry(Strict):
    trace_id: str
    title: str
    behavior: Behavior
    path: str


class Manifest(Strict):
    schema_version: int
    exporter_commit: str
    uncommitted_changes: bool
    repository: str
    datasets: list[DatasetVersion]
    sources: list[FileHash]
    outputs: list[FileHash]
    traces: list[TraceEntry]


# --- experiments.json ------------------------------------------------------------------------------


class RunValue(Strict):
    run: str
    seed: int | None
    value: Num
    denominator: Count
    source: Source


class CellMetric(Strict):
    mean: Num
    std: Num
    runs: list[RunValue]


class PerClass(Strict):
    key: str
    run: str
    action: Action
    precision: float
    recall: float
    f1: float
    support: int


class RunCounts(Strict):
    """Item counts behind a run's rates, counted item by item."""

    run: str
    total: int
    exact: int
    valid: int
    valid_not_exact: int


class Cell(Strict):
    id: str
    label: str
    plain_label: str
    runs: list[str]
    metrics: Annotated[dict[MetricName, CellMetric], AfterValidator(every_metric)]
    per_class: list[PerClass]
    counts: list[RunCounts]


class SeedCounts(Strict):
    seed: int | None
    baseline_run: str
    candidate_run: str
    regressed: int
    improved: int
    both_right: int
    both_wrong: int


class Agreement(Strict):
    """How many items got the very same raw output from both runs."""

    baseline_run: str
    candidate_run: str
    same: int
    count: int


class ComparisonMetric(Strict):
    metric: MetricName
    observed_diff: Num
    bootstrap_mean_diff: Num
    low: Num
    high: Num
    valid_resamples: int
    verdict: Verdict
    source: Source


class Comparison(Strict):
    id: str
    experiment: str
    baseline: str
    candidate: str
    split: Split
    count: int
    resamples: int
    bootstrap_seed: int
    metrics: list[ComparisonMetric]
    counts: list[SeedCounts]
    raw_output_agreement: list[Agreement]


class Experiment(Strict):
    id: str
    split: Split
    count: int
    config: str
    cells: list[Cell]
    comparisons: list[str]


class GridRow(Strict):
    label: str
    cells: list[str]


class Grid(Strict):
    experiment: str
    columns: list[str]
    rows: list[GridRow]
    comparisons: list[str]


class ConfigChange(Strict):
    field: str
    baseline: Scalar
    candidate: Scalar


class Ablation(Strict):
    comparison: str
    title: str
    question: str
    notes: list[str]
    changes: list[ConfigChange]


class Primary(Strict):
    comparison: str
    metric: MetricName


class Experiments(Strict):
    metric_directions: Annotated[dict[MetricName, Direction], AfterValidator(every_metric)]
    experiments: list[Experiment]
    comparisons: list[Comparison]
    primary: Primary
    grid: Grid
    ablations: list[Ablation]
    not_run: list[str]


# --- format_errors.json ----------------------------------------------------------------------------


class FormatErrors(Strict):
    run: str
    count: int
    json_syntax_ok: int
    schema_ok: int
    unparseable: int
    parseable_not_schema: int
    truncated: Count


class FormatErrorsFile(Strict):
    runs: list[FormatErrors]


# --- confusion.json --------------------------------------------------------------------------------


class MatrixCell(Strict):
    key: str  # "row|column"
    row: MatrixRow
    column: MatrixColumn
    decisions: int
    items: list[str]


class Matrix(Strict):
    run: str
    split: Split
    seed: int | None
    cells: list[MatrixCell]
    argument_mismatches: dict[str, int]


class Confusion(Strict):
    default_left: str
    default_right: str
    matrices: list[Matrix]


# --- training.json ---------------------------------------------------------------------------------


class Point(Strict):
    step: int
    value: float


class TrainingRun(Strict):
    run: str
    seed: int
    loss: list[Point]
    eval_loss: list[Point]
    grad_norm: list[Point]
    learning_rate: list[Point]
    best_step: int
    best_eval_loss: float
    global_step: int
    train_examples: int
    validation_examples: int
    validation_splits: list[Split]
    validation_sha256: list[str]
    max_length: int
    max_length_cap: int
    longest_example: Count
    truncated_examples: int
    nan_steps: int
    grad_norm_peak: Point


class TrainingTab(Strict):
    id: str
    label: str
    runs: list[TrainingRun]


class Training(Strict):
    tabs: list[TrainingTab]


# --- resources.json --------------------------------------------------------------------------------


class TrainingMemory(Strict):
    run: str
    gpu: str
    peak_vram_bytes: int
    source: Source


class SpeedModel(Strict):
    gguf: str
    gguf_sha256: str
    gguf_bytes: int
    requests: int
    first_latency_s: float
    median_latency_s: float
    p95_latency_s: float
    output_tokens_per_s: float
    prompt_tokens_per_s: float
    peak_memory_bytes: Count
    source: Source


class Speed(Strict):
    cpu: str
    threads: int
    parallel: int
    requests: int
    llama_cpp: str
    first_in_percentiles: Literal["included", "excluded", "unknown"]
    models: list[SpeedModel]


class Batch(Strict):
    run: str
    gguf: str
    gguf_bytes: int
    threads: int
    split: Split
    count: int
    seconds: float
    exact: int
    source: Source


class Resources(Strict):
    training: list[TrainingMemory]
    speed: Speed
    batch: list[Batch]


# --- cases/index.json and cases/{split}/{item_id}.json ---------------------------------------------


class RunOutcome(Strict):
    exact: bool
    asked: bool
    valid: bool
    false_call: bool | None
    tags: list[ErrorTag]
    cells: list[list[str]]


class ItemComparison(Strict):
    comparison: str
    seed: int | None
    baseline_run: str
    candidate_run: str
    status: Status


class IndexItem(Strict):
    key: str
    split: Split
    dataset_sha256: str
    item_id: str
    group_id: str
    kind: Kind
    summary: str
    gold_actions: list[Action]
    detail: str
    runs: dict[str, RunOutcome]
    comparisons: list[ItemComparison]


class SubsetSeed(Strict):
    seed: int | None
    baseline_run: str
    candidate_run: str
    baseline_asked: int
    candidate_asked: int
    baseline_exact: int
    candidate_exact: int


class Subset(Strict):
    id: str
    split: Split
    group_id: str
    comparison: str
    items: list[str]
    seeds: list[SubsetSeed]


class CaseDefaults(Strict):
    comparison: str
    split: Split
    seed: int
    status: Status


class ShowcaseItem(Strict):
    seed: int
    item_id: str


class Showcase(Strict):
    """The first screen's comparison, the item it opens on, and the regressed item shown below it."""

    comparison: str
    split: Split
    featured: ShowcaseItem
    regressed: ShowcaseItem


class CaseIndex(Strict):
    defaults: CaseDefaults
    showcase: Showcase
    items: list[IndexItem]
    subsets: list[Subset]
    all_seeds_regressed: dict[str, list[str]]


class Call(Strict):
    action: Action
    company: str | None = None
    field: str | None = None
    doc_type: str | None = None
    missing: list[str] | None = None


class PairDetail(Strict):
    rule: PairRule
    gold: Call | None
    prediction: Call | None
    different_fields: list[str]


class RunDetail(Strict):
    output: str
    json_syntax_ok: bool
    schema_ok: bool
    normalized: list[Call]
    pairs: list[PairDetail]


class CaseDetail(Strict):
    key: str
    split: Split
    item_id: str
    group_id: str
    prompt: str
    gold: list[Call]
    runs: dict[str, RunDetail]
    rewrites: "RewriteItem | None" = None


# --- rewrite examples (in their items' cases/test/<item_id>.json) ------------------------------------

RewriteLevel = Literal["vague", "partial", "clear"]
SliceId = Literal[
    "company_referent",
    "company_bare",
    "metric_cue",
    "metric_bare",
    "two_missing",
    "multi_oos_first",
    "multi_oos_later",
    "multi_clarify",
    "multi_tools",
]


class RewriteRun(Strict):
    """One model's measured answer to one rewrite. reproduced compares the raw output with the same
    model's stored output on the original item, for a rewrite worded exactly as the original; else None."""

    calls: list[Call]
    valid: bool
    exact: bool
    reproduced: bool | None


class Rewrite(Strict):
    level: RewriteLevel
    prompt: str
    expected: list[Call]
    same_as_original: bool
    base: RewriteRun
    ft: RewriteRun


class RewriteSlice(Strict):
    """Items shaped like this one, by gold answer and wording: how many the training set holds, and how
    many of the test set's the fine-tuned Q4_K_M model got exactly right."""

    id: SliceId
    train_count: int
    test_exact: int
    test_total: int


class RewriteModel(Strict):
    """A model the rewrites ran on, named as the comparison of its original run names it."""

    run: str
    name: str
    gguf: str
    gguf_sha256: str


class RewriteSetting(Strict):
    """Where the rewrites were measured, and where the slice's test counts come from."""

    rewrites_sha256: str
    environment: str
    image: str
    base: RewriteModel
    ft: RewriteModel
    slice_run: str
    slice_environment: str


class RewriteItem(Strict):
    """One test item's rewrite examples, written after seeing its results. Counted in no metric."""

    tag: ErrorTag
    key: str
    slice: RewriteSlice | None
    setting: RewriteSetting
    rewrites: list[Rewrite]


# --- training-examples.json, guide.json ------------------------------------------------------------


class TrainingExample(Strict):
    item_id: str
    prompt: str
    gold: list[Call]


class TrainingExamples(Strict):
    """Every training item with its gold calls. action_counts counts calls; item_counts counts the
    items holding each action, so an item with two actions is in two categories."""

    split: Literal["train"]
    dataset_sha256: str
    count: int
    action_counts: dict[Action, int]
    item_counts: dict[Action, int]
    multi_action: int
    items: list[TrainingExample]


class Teaching(Strict):
    """The training item the first screen opens with, and a short note that is not part of it."""

    example: TrainingExample
    note: str


class Version(Strict):
    seed: int
    name: str
    run: str


class Shortcut(Strict):
    item_id: str
    label: str


class ActionExample(Strict):
    action: Action
    item_id: str


class Guide(Strict):
    """The first screen's training item, the names of the fine-tuned versions, the scoring screen's
    shortcuts and one training item per action. The test item, comparison and preselected version are
    cases/index.json's showcase.featured."""

    teaching: Teaching
    versions: list[Version]
    shortcuts: list[Shortcut]
    examples: list[ActionExample]


# --- runs.json -------------------------------------------------------------------------------------


class RunRecord(Strict):
    run: str
    kind: Literal["train", "inference"]
    split: Split | None
    seed: int | None
    training_run: str | None
    fields: dict[str, Scalar]
    not_recorded: list[str]


class DatasetInfo(Strict):
    split: Split
    file: str
    count: int
    sha256: str
    sources: list[str]
    groups: int
    generation: str
    labeling: str
    human_review: HumanReview
    exact_duplicates_across_splits: int
    template_overlap: Literal["not_checked"]
    semantic_similarity: Literal["not_checked"]


class Reproduce(Strict):
    title: str
    needs: str
    commands: list[str]


class Runs(Strict):
    system_prompt: str
    prompt_file: str
    runs: list[RunRecord]
    datasets: list[DatasetInfo]
    reproduce: list[Reproduce]


# --- findings.json ---------------------------------------------------------------------------------


NumberFormat = Literal["percent", "pp", "count", "mib", "seconds"]
Format = NumberFormat | Literal["text", "range"]


class TextSegment(Strict):
    text: str


class NumberRef(Strict):
    ref: str
    format: NumberFormat
    value: float


class TextRef(Strict):
    ref: str
    format: Literal["text"]
    value: str


class RangeRef(Strict):
    """The smallest and largest of the referenced values, such as a count over seeds."""

    ref: str
    format: Literal["range"]
    value: tuple[float, float]


RefSegment = Annotated[NumberRef | TextRef | RangeRef, Field(discriminator="format")]


class Evidence(Strict):
    section: Literal["overview", "grid", "confusion", "training", "ablation", "resources", "cases", "playground", "config"]
    comparison: str | None = None
    metric: MetricName | None = None
    split: Split | None = None
    status: Status | None = None
    subset: str | None = None
    all_seeds_regressed: bool = False


class Finding(Strict):
    id: str
    kind: Literal["headline", "risk", "finding", "limitation", "case_entry"]
    title: list[TextSegment | RefSegment]
    body: list[TextSegment | RefSegment]
    evidence: Evidence | None
    direction: Verdict | None


class Findings(Strict):
    findings: list[Finding]


# --- traces/{trace_id}.json ------------------------------------------------------------------------


class TraceEvent(Strict):
    seq: int
    type: EventType
    node: str
    branch: str | None
    attempt: int | None
    start_ms: float
    end_ms: float
    data: dict[str, Scalar | list | dict]


class Recording(Strict):
    trace_id: str
    title: str
    behavior: Behavior
    commit: str
    model: str
    model_sha256: str
    backend: str
    threads: int
    tool_errors: dict[str, list[str]]
    tool_delays_s: dict[str, float]
    questions_tried: int
    questions: list[str]
    supplements: list[str]


class Trace(Strict):
    recording: Recording
    events: list[TraceEvent]


CaseDetail.model_rebuild()

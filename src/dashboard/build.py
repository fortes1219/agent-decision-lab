"""Build each exported document from the sources. `BUILDERS` maps an output file to its builder.

`Context` reads and scores every run once. Before anything is built, each run's metrics are
recomputed from its predictions and compared with its metrics.json; any difference stops the export.
"""

import json
import math
import re
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from functools import cached_property
from pathlib import Path
from typing import get_args

from src.config import ExperimentConfig
from src.dashboard import cases as C
from src.dashboard import contract as K
from src.dashboard.sources import DashboardConfig, Reader, SourceError, comparison_id
from src.metrics import ACTIONS, METRICS, NON_EXECUTING, Sample, compute
from src.prompts import SYSTEM_PROMPT
from src.schemas import Record
from src.split import SPLIT_FILES

TOLERANCE = 1e-12

DIRECTIONS: dict[str, K.Direction] = {name: "higher" for name in METRICS} | {"false_tool_call_rate": "lower"}


def eligible_for_false_calls(s: Sample) -> bool:
    return s.gold_actions.keys() <= NON_EXECUTING


DENOMINATORS: dict[str, Callable[[list[Sample]], int | None]] = {
    "json_validity": len,
    "tool_call_set_exact_match": len,
    "action_accuracy": lambda ss: sum(max(len(s.gold), len(s.prediction)) for s in ss),
    "argument_exact_match": lambda ss: sum(g[0] == p[0] for s in ss for g, p in s.pairs),
    "macro_f1": lambda ss: None,
    "clarify_recall": lambda ss: sum(s.gold_actions["clarify"] for s in ss),
    "false_tool_call_rate": lambda ss: sum(eligible_for_false_calls(s) for s in ss),
}


def num(value: float | None, reason: K.MissingReason = "not_applicable") -> K.Num:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return K.Absent(missing=reason)
    return float(value)


def count(value: int | None, reason: K.MissingReason = "not_applicable") -> K.Count:
    return K.Absent(missing=reason) if value is None else value


def verdict(low: float | None, high: float | None, direction: K.Direction) -> K.Verdict:
    """Read the interval at full precision. An interval that touches zero is unconfirmed."""
    if low is None or high is None:
        return "not_applicable"
    up, down = low > 0, high < 0
    if not (up or down):
        return "unconfirmed"
    return {("higher", True): "improved", ("higher", False): "regressed", ("lower", True): "regressed", ("lower", False): "improved"}[
        (direction, up)
    ]


def run_pairs(baseline: list[str], candidate: list[str], seed_of: Callable[[str], int | None]) -> list[tuple[str, str]]:
    """Pairs of runs over the same items: by training seed when both sides have several runs, else the
    single run against each run of the other side."""
    if len(baseline) == 1 or len(candidate) == 1:
        return [(b, c) for b in baseline for c in candidate]
    by_seed = {seed_of(run): run for run in baseline}
    pairs = [(by_seed.get(seed_of(run)), run) for run in candidate]
    if any(b is None for b, _ in pairs) or len(pairs) != len(baseline):
        raise SourceError(f"runs {baseline} and {candidate} do not share training seeds")
    return pairs


CHECKPOINT_STEP = re.compile(r"checkpoint-(\d+)$")


@dataclass
class Context:
    reader: Reader

    @cached_property
    def config(self) -> DashboardConfig:
        return self.reader.config()

    @cached_property
    def experiments(self) -> dict[str, ExperimentConfig]:
        return {name: self.reader.experiment_config(name) for name in self.config.experiments}

    @cached_property
    def reports(self) -> dict[str, dict]:
        reports = {name: self.reader.report(name) for name in self.config.experiments}
        for name, report in reports.items():
            cells = {cell: data["runs"] for cell, data in report["cells"].items()}
            if cells != {cell: c.runs for cell, c in self.experiments[name].cells.items()}:
                raise SourceError(f"results/{name}/report.json: cells differ from configs/experiments/{name}.yaml")
        return reports

    @cached_property
    def run_split(self) -> dict[str, str]:
        splits: dict[str, str] = {}
        for experiment in self.experiments.values():
            for cell in experiment.cells.values():
                for run in cell.runs:
                    if splits.setdefault(run, experiment.split) != experiment.split:
                        raise SourceError(f"results/{run}: scored on two splits")
        return splits

    @cached_property
    def runs(self) -> list[str]:
        return list(self.run_split)

    def records(self, split: str) -> list[Record]:
        return self.reader.split(split)

    @cached_property
    def scored(self) -> dict[str, list[C.Scored]]:
        scored = {}
        for run in self.runs:
            records = self.records(self.run_split[run])
            outputs = self.reader.predictions(run)
            if outputs.keys() != {r.id for r in records}:
                raise SourceError(f"results/{run}/predictions.jsonl: items differ from {self.run_split[run]}")
            scored[run] = [C.Scored(record, outputs[record.id]) for record in records]
            self.check_metrics(run, [s.sample for s in scored[run]])
        return scored

    def check_metrics(self, run: str, samples: list[Sample]) -> None:
        saved = self.reader.metrics(run)
        if saved["split"] != self.run_split[run] or saved["count"] != len(samples):
            raise SourceError(f"results/{run}/metrics.json: split or count differs")
        for name, value in compute(samples).items():
            kept = saved["metrics"][name]
            same = (kept is None and math.isnan(value)) or (kept is not None and abs(kept - value) <= TOLERANCE)
            if not same:
                raise SourceError(f"results/{run}/metrics.json: {name} differs when recomputed")

    def training_run(self, run: str) -> str | None:
        inference = self.reader.env(run).get("inference", {})
        if "adapter" in inference:
            adapter = inference["adapter"]
            return None if adapter is None else Path(adapter).parent.name
        if run not in self.config.training_runs:
            raise SourceError(f"results/{run}/env.json: no adapter, and configs/dashboard/dashboard.yaml has no training run for it")
        return self.config.training_runs[run]

    def seed(self, run: str) -> int | None:
        trained = self.training_run(run)
        return None if trained is None else self.reader.env(trained)["seed"]

    def outcomes(self, run: str) -> dict[str, C.Scored]:
        return {s.record.id: s for s in self.scored[run]}


# --- experiments.json ------------------------------------------------------------------------------


def run_value(ctx: Context, run: str, metric: str) -> K.RunValue:
    saved = ctx.reader.metrics(run)["metrics"][metric]
    samples = [s.sample for s in ctx.scored[run]]
    return K.RunValue(
        run=run,
        seed=ctx.seed(run),
        value=num(saved),
        denominator=count(DENOMINATORS[metric](samples)),
        source=K.Source(file=f"results/{run}/metrics.json", field=f"metrics.{metric}", run=run),
    )


def per_class(ctx: Context, run: str) -> list[K.PerClass]:
    saved = ctx.reader.metrics(run)["per_class"]
    support = Counter(action for s in ctx.scored[run] for action in s.sample.gold_actions.elements())
    return [K.PerClass(key=f"{run}|{action}", run=run, action=action, support=support[action], **saved[action]) for action in ACTIONS]


def cell(ctx: Context, experiment: str, cell_id: str) -> K.Cell:
    report = ctx.reports[experiment]["cells"][cell_id]
    metrics = {
        metric: K.CellMetric(
            mean=num(summary["mean"]),
            std=num(summary["std"]),
            runs=[run_value(ctx, run, metric) for run in report["runs"]],
        )
        for metric, summary in report["metrics"].items()
    }
    label = ctx.config.cell_labels.get(experiment, {}).get(cell_id, report["label"])
    plain = ctx.config.plain_labels.get(experiment, {}).get(cell_id)
    if plain is None:
        raise SourceError(f"configs/dashboard/dashboard.yaml: plain_labels has no name for {experiment} {cell_id}")
    return K.Cell(
        id=cell_id,
        label=label,
        plain_label=plain,
        runs=report["runs"],
        metrics=metrics,
        per_class=[row for run in report["runs"] for row in per_class(ctx, run)],
        counts=[run_counts(ctx, run) for run in report["runs"]],
    )


def run_counts(ctx: Context, run: str) -> K.RunCounts:
    scored = ctx.scored[run]
    return K.RunCounts(
        run=run,
        total=len(scored),
        exact=sum(s.exact for s in scored),
        valid=sum(s.valid for s in scored),
        valid_not_exact=sum(s.valid and not s.exact for s in scored),
    )


def seed_counts(ctx: Context, baseline: list[str], candidate: list[str]) -> list[K.SeedCounts]:
    rows = []
    for b, c in run_pairs(baseline, candidate, ctx.seed):
        left, right = ctx.outcomes(b), ctx.outcomes(c)
        statuses = Counter(C.status(left[item], right[item]) for item in left)
        seed = ctx.seed(c) if ctx.seed(c) is not None else ctx.seed(b)
        rows.append(K.SeedCounts(seed=seed, baseline_run=b, candidate_run=c, **{k: statuses[k] for k in C.STATUS.values()}))
    return rows


def agreement(ctx: Context, baseline: list[str], candidate: list[str]) -> list[K.Agreement]:
    rows = []
    for b, c in run_pairs(baseline, candidate, ctx.seed):
        left, right = ctx.outcomes(b), ctx.outcomes(c)
        same = sum(left[item].output == right[item].output for item in left)
        rows.append(K.Agreement(baseline_run=b, candidate_run=c, same=same, count=len(left)))
    return rows


def comparison_keys(ctx: Context) -> list[tuple[str, str, str]]:
    """(experiment, baseline, candidate) of every comparison in the reports, in report order."""
    keys = [(name, row["baseline"], row["candidate"]) for name in ctx.experiments for row in ctx.reports[name]["comparisons"]]
    return list(dict.fromkeys(keys))


def comparison(ctx: Context, experiment: str, baseline: str, candidate: str) -> K.Comparison:
    config = ctx.experiments[experiment]
    report = ctx.reports[experiment]
    cells = report["cells"]
    agreed = {(e, b, c) for e, b, c in ctx.config.raw_output_agreement}
    metrics = []
    for item in [r for r in report["comparisons"] if (r["baseline"], r["candidate"]) == (baseline, candidate)]:
        name = item["metric"]
        means = [cells[side]["metrics"][name]["mean"] for side in (baseline, candidate)]
        observed = None if None in means else means[1] - means[0]
        metrics.append(
            K.ComparisonMetric(
                metric=name,
                observed_diff=num(observed),
                bootstrap_mean_diff=num(item["mean_diff"]),
                low=num(item["low"]),
                high=num(item["high"]),
                valid_resamples=item["valid_resamples"],
                verdict=verdict(item["low"], item["high"], DIRECTIONS[name]),
                source=K.Source(file=f"results/{experiment}/report.json", field=f"comparisons[{baseline}->{candidate}].{name}"),
            )
        )
    runs = (config.cells[baseline].runs, config.cells[candidate].runs)
    return K.Comparison(
        id=comparison_id(experiment, baseline, candidate),
        experiment=experiment,
        baseline=baseline,
        candidate=candidate,
        split=config.split,
        count=report["count"],
        resamples=config.bootstrap.resamples,
        bootstrap_seed=config.bootstrap.seed,
        metrics=metrics,
        counts=seed_counts(ctx, *runs),
        raw_output_agreement=agreement(ctx, *runs) if (experiment, baseline, candidate) in agreed else [],
    )


def comparisons(ctx: Context) -> list[K.Comparison]:
    return [comparison(ctx, *key) for key in comparison_keys(ctx)]


def config_changes(ctx: Context, baseline: str, candidate: str) -> list[K.ConfigChange]:
    left, right = flat_run_fields(ctx, baseline), flat_run_fields(ctx, candidate)
    ignored = ("env.seed", "env.training.best_checkpoint", "env.training.best_eval_loss", "env.training.peak_vram_bytes")
    names = sorted((left.keys() | right.keys()) - set(ignored))
    return [
        K.ConfigChange(field=name, baseline=left.get(name), candidate=right.get(name))
        for name in names
        if left.get(name) != right.get(name)
    ]


def experiments(ctx: Context) -> K.Experiments:
    built = comparisons(ctx)
    ids = {c.id for c in built}
    cfg = ctx.config

    def known(experiment: str, baseline: str, candidate: str) -> str:
        cid = comparison_id(experiment, baseline, candidate)
        if cid not in ids:
            raise SourceError(f"configs/dashboard/dashboard.yaml: {cid} is not in results/{experiment}/report.json")
        return cid

    p = cfg.primary
    return K.Experiments(
        metric_directions=DIRECTIONS,
        experiments=[
            K.Experiment(
                id=name,
                split=config.split,
                count=ctx.reports[name]["count"],
                config=f"configs/experiments/{name}.yaml",
                cells=[cell(ctx, name, cell_id) for cell_id in config.cells],
                comparisons=[c.id for c in built if c.experiment == name],
            )
            for name, config in ctx.experiments.items()
        ],
        comparisons=built,
        primary=K.Primary(comparison=known(p.experiment, p.baseline, p.candidate), metric=p.metric),
        grid=K.Grid(
            experiment=cfg.grid.experiment,
            columns=cfg.grid.columns,
            rows=[K.GridRow(label=row.label, cells=row.cells) for row in cfg.grid.rows],
            comparisons=[known(cfg.grid.experiment, b, c) for b, c in cfg.grid.comparisons],
        ),
        ablations=[
            K.Ablation(
                comparison=known(a.experiment, *a.pair),
                title=a.title,
                question=a.question,
                notes=a.notes,
                changes=config_changes(ctx, *a.changes) if a.changes else [],
            )
            for a in cfg.ablations
        ],
        not_run=cfg.not_run,
    )


# --- format_errors.json ----------------------------------------------------------------------------


def format_errors(ctx: Context) -> K.FormatErrorsFile:
    rows = []
    for run in ctx.runs:
        scored = ctx.scored[run]
        syntax = sum(s.syntax_ok for s in scored)
        schema = sum(s.valid for s in scored)
        rows.append(
            K.FormatErrors(
                run=run,
                count=len(scored),
                json_syntax_ok=syntax,
                schema_ok=schema,
                unparseable=len(scored) - syntax,
                parseable_not_schema=syntax - schema,
                truncated=K.Absent(missing="not_recorded"),
            )
        )
    return K.FormatErrorsFile(runs=rows)


# --- confusion.json --------------------------------------------------------------------------------


# Every place a decision can land, zeros included; an extra call has no gold to miss or to break.
MATRIX_PLACES = [
    (row, column)
    for row in get_args(K.MatrixRow)
    for column in get_args(K.MatrixColumn)
    if not (row == "extra" and column in ("missed", "format_error"))
]


def matrix(ctx: Context, run: str) -> K.Matrix:
    decisions: Counter = Counter()
    items: dict[tuple[str, str], list[str]] = defaultdict(list)
    mismatches: Counter = Counter()
    for s in ctx.scored[run]:
        found = C.cells(s)
        decisions.update(found)
        for place in dict.fromkeys(found):
            items[place].append(s.record.id)
        mismatches.update(C.argument_mismatches(s))
    return K.Matrix(
        run=run,
        split=ctx.run_split[run],
        seed=ctx.seed(run),
        cells=[
            K.MatrixCell(
                key=f"{row}|{column}", row=row, column=column, decisions=decisions[(row, column)], items=items[(row, column)]
            )
            for row, column in MATRIX_PLACES
        ],
        argument_mismatches={action: mismatches[action] for action in ACTIONS},
    )


def confusion(ctx: Context) -> K.Confusion:
    sides = (ctx.config.confusion.left, ctx.config.confusion.right)
    unknown = [run for run in sides if run not in ctx.run_split]
    if unknown:
        raise SourceError(f"configs/dashboard/dashboard.yaml: confusion runs {unknown} are in no experiment")
    return K.Confusion(default_left=sides[0], default_right=sides[1], matrices=[matrix(ctx, run) for run in ctx.runs])


# --- training.json ---------------------------------------------------------------------------------


def points(rows: list, name: str) -> list[K.Point]:
    return [K.Point(step=row.step, value=getattr(row, name)) for row in rows if getattr(row, name) is not None and not math.isnan(getattr(row, name))]


def training_run(ctx: Context, run: str) -> K.TrainingRun:
    env = ctx.reader.env(run)
    training = env["training"]
    config = ctx.reader.train_config(run)
    rows = ctx.reader.loss(run)
    best = CHECKPOINT_STEP.search(training["best_checkpoint"] or "")
    if best is None:
        raise SourceError(f"results/{run}/env.json: training.best_checkpoint names no step")
    grad = points(rows, "grad_norm")
    nan_steps = sum(
        any(isinstance(v, float) and math.isnan(v) for v in (row.loss, row.eval_loss, row.grad_norm, row.learning_rate)) for row in rows
    )
    return K.TrainingRun(
        run=run,
        seed=env["seed"],
        loss=points(rows, "loss"),
        eval_loss=points(rows, "eval_loss"),
        grad_norm=grad,
        learning_rate=points(rows, "learning_rate"),
        best_step=int(best.group(1)),
        best_eval_loss=training["best_eval_loss"],
        global_step=training["global_step"],
        train_examples=training["train_examples"],
        validation_examples=training["validation_examples"],
        validation_splits=config.data.validation,
        validation_sha256=[ctx.reader.split_sha256(name) for name in config.data.validation],
        max_length=training["max_length"],
        max_length_cap=config.training.max_length_cap,
        longest_example=K.Absent(missing="not_recorded"),
        truncated_examples=training["truncated_train_examples"],
        nan_steps=nan_steps,
        grad_norm_peak=max(grad, key=lambda point: point.value),
    )


def training(ctx: Context) -> K.Training:
    return K.Training(
        tabs=[K.TrainingTab(id=tab.id, label=tab.label, runs=[training_run(ctx, run) for run in tab.runs]) for tab in ctx.config.training]
    )


# --- resources.json --------------------------------------------------------------------------------


GGUF_FILES = Path("results/gguf/files.json")


def resources(ctx: Context) -> K.Resources:
    cfg = ctx.config.resources
    gguf = {entry["sha256"]: entry for entry in ctx.reader.json(GGUF_FILES)["files"]}
    speed_path = Path("results") / cfg.speed / "speed.json"
    speed = ctx.reader.json(speed_path)
    train_runs = [run for tab in ctx.config.training for run in tab.runs]

    def size_of(sha: str, where: str) -> int:
        if sha not in gguf:
            raise SourceError(f"{where}: its GGUF is not in {GGUF_FILES.as_posix()}")
        return gguf[sha]["bytes"]

    def batch(run: str) -> K.Batch:
        env = ctx.reader.env(run)
        return K.Batch(
            run=run,
            gguf=env["gguf"],
            gguf_bytes=size_of(env["gguf_sha256"], f"results/{run}/env.json"),
            threads=env["threads"],
            split=env["inference"]["split"],
            count=env["inference"]["count"],
            seconds=env["inference"]["seconds"],
            exact=sum(s.exact for s in ctx.scored[run]),
            source=K.Source(file=f"results/{run}/env.json", field="inference.seconds", run=run),
        )

    return K.Resources(
        training=[
            K.TrainingMemory(
                run=run,
                gpu=ctx.reader.env(run)["gpu"],
                peak_vram_bytes=ctx.reader.env(run)["training"]["peak_vram_bytes"],
                source=K.Source(file=f"results/{run}/env.json", field="training.peak_vram_bytes", run=run),
            )
            for run in train_runs
        ],
        speed=K.Speed(
            cpu=speed["cpu"],
            threads=speed["threads"],
            parallel=speed["parallel"],
            requests=speed["requests"],
            llama_cpp=speed["llama_cpp"],
            first_in_percentiles=cfg.first_in_percentiles,
            models=[
                K.SpeedModel(
                    **{k: m[k] for k in ("gguf", "gguf_sha256", "gguf_bytes", "requests", "first_latency_s", "median_latency_s", "p95_latency_s", "output_tokens_per_s", "prompt_tokens_per_s")},
                    peak_memory_bytes=count(m["peak_memory_bytes"], "not_recorded"),
                    source=K.Source(file=speed_path.as_posix(), field=f"models[{m['gguf']}]"),
                )
                for m in speed["models"]
            ],
        ),
        batch=[batch(run) for run in cfg.batch],
    )


# --- cases -----------------------------------------------------------------------------------------


def case_key(split: str, sha: str, item_id: str) -> str:
    return f"{split}@{sha[:12]}/{item_id}"


def detail_path(split: str, item_id: str) -> str:
    return f"cases/{split}/{item_id}.json"


def case_comparisons(ctx: Context) -> list[tuple[str, list[tuple[str, str]], str]]:
    """(comparison id, run pairs, split) for every comparison in every experiment."""
    rows = []
    for name, baseline, candidate in comparison_keys(ctx):
        config = ctx.experiments[name]
        pairs = run_pairs(config.cells[baseline].runs, config.cells[candidate].runs, ctx.seed)
        rows.append((comparison_id(name, baseline, candidate), pairs, config.split))
    return rows


def run_outcome(s: C.Scored) -> K.RunOutcome:
    return K.RunOutcome(
        exact=s.exact, asked=s.asked, valid=s.valid, false_call=s.false_call, tags=C.tags(s), cells=[list(place) for place in C.cells(s)]
    )


def subset(ctx: Context, cfg) -> K.Subset:
    records = [r for r in ctx.records(cfg.split) if r.group_id == cfg.group_id]
    if not records:
        raise SourceError(f"configs/dashboard/dashboard.yaml: subset {cfg.id} matches no item")
    ids = {r.id for r in records}
    config = ctx.experiments[cfg.experiment]
    if config.split != cfg.split:
        raise SourceError(f"configs/dashboard/dashboard.yaml: subset {cfg.id} and {cfg.experiment} use different splits")
    seeds = []
    for b, c in run_pairs(config.cells[cfg.pair[0]].runs, config.cells[cfg.pair[1]].runs, ctx.seed):
        left = [s for s in ctx.scored[b] if s.record.id in ids]
        right = [s for s in ctx.scored[c] if s.record.id in ids]
        seeds.append(
            K.SubsetSeed(
                seed=ctx.seed(c),
                baseline_run=b,
                candidate_run=c,
                baseline_asked=sum(s.asked for s in left),
                candidate_asked=sum(s.asked for s in right),
                baseline_exact=sum(s.exact for s in left),
                candidate_exact=sum(s.exact for s in right),
            )
        )
    return K.Subset(
        id=cfg.id,
        split=cfg.split,
        group_id=cfg.group_id,
        comparison=comparison_id(cfg.experiment, *cfg.pair),
        items=sorted(ids),
        seeds=seeds,
    )


def case_documents(ctx: Context) -> dict[str, K.CaseIndex | K.CaseDetail]:
    """cases/index.json and one detail file per item, checked against each other."""
    comparisons_ = case_comparisons(ctx)
    runs_by_split: dict[str, list[str]] = defaultdict(list)
    for run in ctx.runs:
        runs_by_split[ctx.run_split[run]].append(run)
    items, details = [], {}
    for split, runs in runs_by_split.items():
        sha = ctx.reader.split_sha256(split)
        outcomes = {run: ctx.outcomes(run) for run in runs}
        for record in ctx.records(split):
            key = case_key(split, sha, record.id)
            path = detail_path(split, record.id)
            if path in details:
                raise SourceError(f"{path}: two items share this path")
            scored = {run: outcomes[run][record.id] for run in runs}
            gold = json.loads(record.completion)["tool_calls"]
            items.append(
                K.IndexItem(
                    key=key,
                    split=split,
                    dataset_sha256=sha,
                    item_id=record.id,
                    group_id=record.group_id,
                    kind=C.kind_of(record),
                    summary=C.summary(record.prompt),
                    gold_actions=C.gold_actions(record),
                    detail=path,
                    runs={run: run_outcome(s) for run, s in scored.items()},
                    comparisons=[
                        K.ItemComparison(
                            comparison=cid,
                            seed=ctx.seed(c) if ctx.seed(c) is not None else ctx.seed(b),
                            baseline_run=b,
                            candidate_run=c,
                            status=C.status(scored[b], scored[c]),
                        )
                        for cid, pairs, cmp_split in comparisons_
                        if cmp_split == split
                        for b, c in pairs
                    ],
                )
            )
            details[path] = K.CaseDetail(
                key=key,
                split=split,
                item_id=record.id,
                group_id=record.group_id,
                prompt=record.prompt,
                gold=[K.Call(**call) for call in gold],
                runs={
                    run: K.RunDetail(
                        output=s.output,
                        json_syntax_ok=s.syntax_ok,
                        schema_ok=s.valid,
                        normalized=[K.Call(**C.call_of(k)) for k in s.sample.prediction],
                        pairs=[K.PairDetail(**p) for p in C.pair_details(s)],
                    )
                    for run, s in scored.items()
                },
            )
    keys = [item.key for item in items]
    if len(keys) != len(set(keys)):
        raise SourceError("cases/index.json: repeated item key")
    d = ctx.config.cases.default
    default_id = comparison_id(d.experiment, *d.pair)
    if default_id not in {cid for cid, _, _ in comparisons_}:
        raise SourceError(f"configs/dashboard/dashboard.yaml: default case comparison {default_id} does not exist")
    everywhere = {}
    for experiment, baseline, candidate in ctx.config.cases.all_seeds_regressed:
        cid = comparison_id(experiment, baseline, candidate)
        everywhere[cid] = sorted(
            item.item_id
            for item in items
            if (rows := [c for c in item.comparisons if c.comparison == cid]) and all(c.status == "regressed" for c in rows)
        )
    index = K.CaseIndex(
        defaults=K.CaseDefaults(comparison=default_id, split=ctx.experiments[d.experiment].split, seed=d.seed, status=d.status),
        showcase=showcase(ctx, items),
        items=items,
        subsets=[subset(ctx, s) for s in ctx.config.cases.subsets],
        all_seeds_regressed=everywhere,
    )
    check_cases(index, details, comparisons_)
    return {"cases/index.json": index, **details}


def showcase(ctx: Context, items: list[K.IndexItem]) -> K.Showcase:
    """The first screen's two items, each an item of the comparison at its seed; the second regressed."""
    cfg = ctx.config.showcase
    cid = comparison_id(cfg.experiment, *cfg.pair)
    split = ctx.experiments[cfg.experiment].split
    status = {
        (row.seed, item.item_id): row.status for item in items if item.split == split for row in item.comparisons if row.comparison == cid
    }
    picks = {"featured": cfg.featured, "regressed": cfg.regressed}
    for name, pick in picks.items():
        if (pick.seed, pick.item) not in status:
            raise SourceError(f"configs/dashboard/dashboard.yaml: showcase {name} {pick.item} is not an item of {cid} at seed {pick.seed}")
    if status[(cfg.regressed.seed, cfg.regressed.item)] != "regressed":
        raise SourceError(f"configs/dashboard/dashboard.yaml: showcase regressed {cfg.regressed.item} did not regress in {cid}")
    return K.Showcase(
        comparison=cid,
        split=split,
        **{name: K.ShowcaseItem(seed=pick.seed, item_id=pick.item) for name, pick in picks.items()},
    )


def check_cases(index: K.CaseIndex, details: dict, comparisons_: list) -> None:
    """Every index row has its detail file, and every run pair's four groups add up to its items."""
    for item in index.items:
        detail = details.get(item.detail)
        if detail is None or detail.key != item.key or set(detail.runs) != set(item.runs):
            raise SourceError(f"cases/index.json: {item.key} and {item.detail} disagree")
    for cid, pairs, split in comparisons_:
        size = sum(item.split == split for item in index.items)
        for b, c in pairs:
            total = sum(1 for item in index.items for row in item.comparisons if (row.comparison, row.baseline_run, row.candidate_run) == (cid, b, c))
            if total != size:
                raise SourceError(f"cases/index.json: {cid} {b}->{c} groups add up to {total}, not {size}")


# --- training-examples.json, guide.json ------------------------------------------------------------


def training_example(record: Record) -> K.TrainingExample:
    calls = json.loads(record.completion)["tool_calls"]
    return K.TrainingExample(item_id=record.id, prompt=record.prompt, gold=[K.Call(**call) for call in calls])


def training_examples(ctx: Context) -> K.TrainingExamples:
    records = ctx.records("train")
    if not records:
        raise SourceError(f"datasets/{SPLIT_FILES['train']}: no items")
    items = [training_example(record) for record in records]
    actions = [[call.action for call in item.gold] for item in items]
    return K.TrainingExamples(
        split="train",
        dataset_sha256=ctx.reader.split_sha256("train"),
        count=len(items),
        action_counts={action: sum(row.count(action) for row in actions) for action in ACTIONS},
        item_counts={action: sum(action in row for row in actions) for action in ACTIONS},
        multi_action=sum(len(row) > 1 for row in actions),
        items=items,
    )


def guide(ctx: Context, index: K.CaseIndex) -> K.Guide:
    """The guide settings, checked: training items exist and hold the action they stand for, every
    seed of the showcase's candidate has a distinct name, and the shortcuts hold each status once at
    the showcase's seed. Errors name the setting and item ids, never an item's text."""
    cfg = ctx.config.guide
    where = "configs/dashboard/dashboard.yaml: guide"
    train = {record.id: record for record in ctx.records("train")}
    unknown = [item for item in (cfg.teaching.item, *cfg.examples.values()) if item not in train]
    if unknown:
        raise SourceError(f"{where} names {', '.join(unknown)}, not items of train")
    if set(cfg.examples) != set(ACTIONS):
        raise SourceError(f"{where} examples need one training item for each of {', '.join(ACTIONS)}")
    wrong = [item for action, item in cfg.examples.items() if action not in C.gold_actions(train[item])]
    if wrong:
        raise SourceError(f"{where} examples {', '.join(wrong)} do not hold the action they stand for")
    show = ctx.config.showcase
    candidates = ctx.experiments[show.experiment].cells[show.pair[1]].runs
    seeds = {ctx.seed(run): run for run in candidates}
    if set(cfg.versions) != set(seeds) or len(set(cfg.versions.values())) != len(cfg.versions):
        raise SourceError(f"{where} versions need one distinct name for each seed of {show.pair[1]}: {sorted(seeds)}")
    featured = index.showcase.featured
    status = {
        item.item_id: row.status
        for item in index.items
        if item.split == index.showcase.split
        for row in item.comparisons
        if row.comparison == index.showcase.comparison and row.seed == featured.seed
    }
    shortcuts = [s.item for s in cfg.shortcuts]
    outside = [item for item in shortcuts if item not in status]
    if outside:
        raise SourceError(f"{where} shortcuts {', '.join(outside)} are not items of {index.showcase.comparison}")
    if sorted(status[item] for item in shortcuts) != sorted(get_args(K.Status)):
        raise SourceError(f"{where} shortcuts need each status once at seed {featured.seed}")
    return K.Guide(
        teaching=K.Teaching(example=training_example(train[cfg.teaching.item]), note=cfg.teaching.note),
        versions=[K.Version(seed=seed, name=cfg.versions[seed], run=run) for seed, run in seeds.items()],
        shortcuts=[K.Shortcut(item_id=s.item, label=s.label) for s in cfg.shortcuts],
        examples=[K.ActionExample(action=action, item_id=cfg.examples[action]) for action in ACTIONS],
    )


# --- runs.json -------------------------------------------------------------------------------------


def flatten(prefix: str, value) -> dict[str, K.Scalar]:
    if isinstance(value, dict):
        return {k: v for key, item in value.items() for k, v in flatten(f"{prefix}.{key}", item).items()}
    if isinstance(value, list):
        return {prefix: json.dumps(value, ensure_ascii=False)}
    return {prefix: value}


def flat_run_fields(ctx: Context, run: str) -> dict[str, K.Scalar]:
    """env.json and config.yaml as dotted keys. config.yaml is read as a TrainConfig, so settings a
    run left at their default (such as E1's data splits) show their value."""
    fields = flatten("env", ctx.reader.env(run))
    if not ctx.reader.has_run_config(run):
        return fields
    return fields | flatten("config", ctx.reader.train_config(run).model_dump(mode="json"))


# What section 4.9 asks every run to show, and the fields that would hold it.
EXPECTED_FIELDS = {
    "train": {
        "程式 commit": ("env.commit",),
        "模型 revision": ("config.model.revision",),
        "prompt 版本": ("env.prompt_sha256",),
        "套件": ("env.packages.torch",),
        "硬體": ("env.gpu",),
        "訓練參數": ("config.training.learning_rate",),
        "seed": ("env.seed",),
        "checkpoint": ("env.training.best_checkpoint",),
        "Adapter 雜湊": ("env.adapter_sha256",),
    },
    "inference": {
        "程式 commit": ("env.commit",),
        "模型 revision": ("config.model.revision",),
        "prompt 版本": ("env.prompt_sha256",),
        "套件": ("env.packages.torch", "env.llama_cpp.version"),
        "硬體": ("env.gpu", "env.cpu"),
        "解碼設定": ("env.inference.generation_config.do_sample", "env.sampling.temperature"),
        "解碼 Schema": ("env.inference.constrained", "env.schema_changes"),
        "Adapter": ("env.inference.adapter", "env.gguf"),
        "GGUF 雜湊": ("env.gguf_sha256",),
    },
}


def run_record(ctx: Context, run: str, kind: str) -> K.RunRecord:
    fields = flat_run_fields(ctx, run)
    missing = [label for label, keys in EXPECTED_FIELDS[kind].items() if not any(k in fields for k in keys)]
    if kind == "inference" and "env.gguf" not in fields and "env.inference.adapter" in fields:
        missing = [label for label in missing if label != "GGUF 雜湊"]
    is_train = kind == "train"
    return K.RunRecord(
        run=run,
        kind=kind,
        split=None if is_train else ctx.run_split[run],
        seed=ctx.reader.env(run)["seed"] if is_train else ctx.seed(run),
        training_run=None if is_train else ctx.training_run(run),
        fields=fields,
        not_recorded=missing,
    )


def dataset_info(ctx: Context, split: str, prompts_elsewhere: Counter) -> K.DatasetInfo:
    records = ctx.records(split)
    own = Counter(r.prompt for r in records)
    return K.DatasetInfo(
        split=split,
        file=f"datasets/{SPLIT_FILES[split]}",
        count=len(records),
        sha256=ctx.reader.split_sha256(split),
        sources=sorted({r.source for r in records}),
        groups=len({r.group_id for r in records}),
        generation=ctx.config.datasets[split].generation,
        labeling="datasets/LABELING.md",
        human_review=ctx.config.datasets[split].human_review,
        exact_duplicates_across_splits=sum(prompts_elsewhere[r.prompt] - own[r.prompt] > 0 for r in records),
        template_overlap="not_checked",
        semantic_similarity="not_checked",
    )


def runs(ctx: Context) -> K.Runs:
    train_runs = [run for tab in ctx.config.training for run in tab.runs]
    splits = list(ctx.config.datasets)
    every_prompt = Counter(r.prompt for split in splits for r in ctx.records(split))
    return K.Runs(
        system_prompt=SYSTEM_PROMPT,
        prompt_file="src/prompts.py",
        runs=[run_record(ctx, run, "train") for run in train_runs] + [run_record(ctx, run, "inference") for run in ctx.runs],
        datasets=[dataset_info(ctx, split, every_prompt) for split in splits],
        reproduce=[K.Reproduce(**r.model_dump()) for r in ctx.config.reproduce],
    )


def datasets(ctx: Context) -> list[K.DatasetVersion]:
    return [
        K.DatasetVersion(split=split, file=f"datasets/{SPLIT_FILES[split]}", sha256=ctx.reader.split_sha256(split), count=len(ctx.records(split)))
        for split in ctx.config.datasets
    ]

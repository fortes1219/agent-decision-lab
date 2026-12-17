"""Build the experiment table and paired bootstrap comparisons from results/<run_id>/.

    uv run python -m src.report --config configs/experiments/e1.yaml

Writes results/<name>/report.json and report.md. Cell values come from each run's metrics.json;
the bootstrap re-reads predictions and gold, so the test split goes through its hash check again.
"""

import argparse
import json
import statistics
from pathlib import Path

from src.config import ExperimentConfig, load_config
from src.evaluate import METRICS_FILE, load_samples, nan_to_none
from src.metrics import METRICS, bootstrap
from src.split import DATASETS

RESULTS = Path(__file__).resolve().parent.parent / "results"

NOTES = (
    "Cells with several runs show mean ± sample standard deviation over training seeds.",
    "Bootstrap CIs cover only the sampling of test items, not training seed variation; see ± for seeds.",
    "n/a: the metric has no denominator in at least one run.",
    "false_tool_call_rate: an invalid output counts as no tool call, so read it next to json_validity.",
)


def read_metrics(run_dir: Path, split: str) -> dict:
    metrics = json.loads((run_dir / METRICS_FILE).read_text(encoding="utf-8"))
    if metrics["split"] != split:
        raise ValueError(f"{run_dir.name}/{METRICS_FILE} scores {metrics['split']}, not {split}")
    return metrics


def summary(values: list[float | None]) -> dict:
    if None in values:
        return {"values": values, "mean": None, "std": None}
    std = statistics.stdev(values) if len(values) > 1 else None
    return {"values": values, "mean": statistics.fmean(values), "std": std}


def build_report(config: ExperimentConfig, results: Path = RESULTS, datasets: Path = DATASETS) -> dict:
    runs = {name: [results / run for run in cell.runs] for name, cell in config.cells.items()}
    scored = {name: [read_metrics(run, config.split) for run in dirs] for name, dirs in runs.items()}
    cells = {
        name: {
            "label": config.cells[name].label,
            "runs": config.cells[name].runs,
            "metrics": {m: summary([s["metrics"][m] for s in scored[name]]) for m in config.metrics},
        }
        for name in config.cells
    }
    samples = {name: [load_samples(run, config.split, datasets) for run in dirs] for name, dirs in runs.items()}
    settings = config.bootstrap
    comparisons = [
        {"baseline": c.baseline, "candidate": c.candidate, "metric": metric}
        | bootstrap(samples[c.baseline], samples[c.candidate], METRICS[metric], settings.resamples, settings.seed)
        for c in config.comparisons
        for metric in config.metrics
    ]
    count = next(iter(scored.values()))[0]["count"]
    return nan_to_none({"name": config.name, "split": config.split, "count": count, "cells": cells, "comparisons": comparisons})


def format_values(values: list[float | None]) -> str:
    if None in values:
        return "n/a"
    if len(values) == 1:
        return f"{values[0]:.3f}"
    return f"{statistics.fmean(values):.3f} ± {statistics.stdev(values):.3f}"


def format_signed(value: float | None) -> str:
    return "n/a" if value is None else f"{value:+.3f}"


def excludes_zero(row: dict) -> str:
    if row["low"] is None:
        return "n/a"
    return "yes" if row["low"] > 0 or row["high"] < 0 else "no"


def render_markdown(config: ExperimentConfig, report: dict) -> str:
    names = list(config.cells)
    header = " | ".join(f"{n}: {config.cells[n].label}" for n in names)
    lines = [
        f"## {report['name']} on {report['split']} (n = {report['count']})",
        "",
        f"| Metric | {header} |",
        "|---" * (len(names) + 1) + "|",
    ]
    for metric in config.metrics:
        values = [format_values(report["cells"][n]["metrics"][metric]["values"]) for n in names]
        lines.append(f"| {metric} | " + " | ".join(values) + " |")
    lines += ["", *(f"- {note}" for note in NOTES), ""]
    settings = config.bootstrap
    lines += [
        f"### Paired bootstrap ({settings.resamples} resamples, seed {settings.seed})",
        "",
        "Difference is candidate - baseline. A cell with several runs enters as the mean over its runs "
        "on each resample. Claim a difference only when the 95% CI excludes 0.",
        "",
        "| Comparison | Metric | Difference | 95% CI | CI excludes 0 |",
        "|---|---|---|---|---|",
    ]
    for row in report["comparisons"]:
        ci = f"[{format_signed(row['low'])}, {format_signed(row['high'])}]"
        label = f"{row['candidate']} - {row['baseline']}"
        lines.append(f"| {label} | {row['metric']} | {format_signed(row['mean_diff'])} | {ci} | {excludes_zero(row)} |")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--results", type=Path, default=RESULTS)
    args = parser.parse_args(argv)
    config = load_config(args.config, ExperimentConfig)
    report = build_report(config, args.results)
    markdown = render_markdown(config, report)
    out = args.results / config.name
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    (out / "report.md").write_text(markdown, encoding="utf-8")
    print(markdown)


if __name__ == "__main__":
    main()

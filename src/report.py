"""Build the experiment table and paired bootstrap comparisons from results/<run_id>/.

    uv run python -m src.report --config configs/experiments/e1.yaml

Writes results/<name>/report.json and report.md. Cell values come from each run's metrics.json;
the bootstrap re-reads predictions and gold, so the test split goes through its hash check again.
The readme_* functions give the blocks cog writes into README.md and README_tzh.md.
"""

import argparse
import json
import math
import statistics
from pathlib import Path

from src.config import ExperimentConfig, load_config
from src.evaluate import METRICS_FILE, load_samples, nan_to_none
from src.metrics import METRICS, bootstrap
from src.split import DATASETS

RESULTS = Path("results")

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


# --- README blocks ---------------------------------------------------------------------------------
# README.md and README_tzh.md call these from cog blocks: uv run cog -I . -r README.md README_tzh.md

E1_REPORT = RESULTS / "e1" / "report.json"
DASHBOARD_DATA = Path("dashboard/public/data")
README_METRIC = "tool_call_set_exact_match"
README_GRID = (("A", "B"), ("C", "D"))
MATRIX_ROWS = ("market_data", "retrieve", "clarify", "out_of_scope", "extra")
MATRIX_COLUMNS = ("market_data", "retrieve", "clarify", "out_of_scope", "missed", "format_error")

README_TEXT = {
    "en": {
        "headline": (
            "With the same JSON constraint on all {n} test questions, **exact match rose from {b} to {d}** "
            "on average across three LoRA training runs. The observed gain was **{diff} percentage points** "
            "(95% paired bootstrap CI, {low} to {high} points)."
        ),
        "grid_head": "| Exact match per question | Unconstrained | JSON-constrained |",
        "rows": ("Base model", "LoRA (mean ± sample SD)"),
        "counts": (
            "With JSON constraints, the base model produced **{valid} schema-valid outputs**. "
            "Only **{exact}** matched the reference in full. The three LoRA runs answered **{scores}** "
            "of the same {total} questions correctly, in seed order."
        ),
        "followup": (
            "Across {n} follow-up questions, mean exact match rose from **{old} to {new}** after retraining. "
            "The {missing} cases that still needed clarification tell a different story. "
            "Across the three seeds, the models got **{before}** of those questions right before retraining "
            "and **{after}** afterward."
        ),
        "quantization": (
            "On llama.cpp, the retrained seed 17 model answered **{f16}/{n}** single-turn questions correctly "
            "in F16 and **{q4}/{n}** in Q4_K_M. Its GGUF file shrank from **{large} to {small} MiB**."
        ),
        "matrix_head": "Gold \\ output",
        "loss_title": "Training loss, seed {seed} (best validation loss {best:.4f} at step {step})",
        "loss_x": "step",
        "loss_y": "loss",
    },
    "zh": {
        "headline": (
            "同樣限制 JSON 格式，兩組模型作答同一批 {n} 題。"
            "原始模型的整題完全命中率為 **{b}**，三次 LoRA 微調後平均為 **{d}**。"
            "觀測差值為 **{diff} 個百分點**（配對 bootstrap 的 95% 信賴區間為 {low} 至 {high} 個百分點）。"
        ),
        "grid_head": "| 整題完全命中率 | 不限制格式 | 限制 JSON 格式 |",
        "rows": ("原始模型", "LoRA（平均值 ± 樣本標準差）"),
        "counts": (
            "限制 JSON 格式後，原始模型有 **{valid} 題符合格式**，卻只有 **{exact} 題整題答對**。"
            "三個微調版本作答同一批 {total} 題，依序答對 **{scores} 題**。"
        ),
        "followup": (
            "在 {n} 道補充問答中，重訓後的平均整題完全命中率從 **{old} 提升到 {new}**。"
            "但在補充後仍需追問的 {missing} 題中，重訓前各版答對 **{before} 題**，重訓後答對 **{after} 題**。"
        ),
        "quantization": (
            "重訓版 seed 17 在同一批 {n} 道單輪題上，F16 答對 **{f16} 題**，Q4_K_M 答對 **{q4} 題**。"
            "GGUF 檔案從 **{large} MiB 縮小到 {small} MiB**。"
        ),
        "matrix_head": "標準答案 \\ 輸出",
        "loss_title": "訓練 loss，seed {seed}（驗證 loss 最低 {best:.4f}，在第 {step} 步）",
        "loss_x": "步數",
        "loss_y": "loss",
    },
}


def percent(value: float) -> str:
    return f"{value:.2%}"


def points_signed(value: float) -> str:
    return f"{value * 100:+.2f}"


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def grid_cell(cell: dict) -> str:
    metric = cell["metrics"][README_METRIC]
    if metric["std"] is None:
        return percent(metric["mean"])
    return f"{percent(metric['mean'])} ± {metric['std'] * 100:.2f} pp"


def readme_headline(lang: str, path: Path = E1_REPORT, data: Path = DASHBOARD_DATA) -> str:
    report = read_json(path)
    row = next(
        c for c in report["comparisons"]
        if (c["baseline"], c["candidate"], c["metric"]) == ("B", "D", README_METRIC)
    )
    baseline, tuned = (report["cells"][cell]["metrics"][README_METRIC]["mean"] for cell in ("B", "D"))
    # The report's mean_diff averages resamples. The dashboard exports the observed difference separately.
    comparisons = read_json(data / "experiments.json")["comparisons"]
    comparison = next(c for c in comparisons if c["id"] == "e1-B..e1-D")
    observed = next(m["observed_diff"] for m in comparison["metrics"] if m["metric"] == README_METRIC)
    if comparison["count"] != report["count"] or not math.isclose(observed, tuned - baseline, abs_tol=1e-12):
        raise ValueError("experiments.json disagrees with the E1 report. Refresh the dashboard export before running Cog.")
    return README_TEXT[lang]["headline"].format(
        d=percent(tuned),
        b=percent(baseline),
        n=report["count"],
        diff=points_signed(observed),
        low=points_signed(row["low"]),
        high=points_signed(row["high"]),
    )


def readme_grid(lang: str, path: Path = E1_REPORT) -> str:
    cells = read_json(path)["cells"]
    text = README_TEXT[lang]
    lines = [text["grid_head"], "|---|---|---|"]
    lines += [f"| {label} | " + " | ".join(grid_cell(cells[c]) for c in row) + " |" for label, row in zip(text["rows"], README_GRID)]
    return "\n".join(lines)


def readme_counts(lang: str, data: Path = DASHBOARD_DATA) -> str:
    experiments = read_json(data / "experiments.json")["experiments"]
    e1 = next(e for e in experiments if e["id"] == "e1")
    counts = {row["run"]: row for cell in e1["cells"] for row in cell["counts"]}
    scores = [str(counts[f"e1-d-s{seed}"]["exact"]) for seed in (17, 42, 1234)]
    joined = f"{scores[0]}, {scores[1]} and {scores[2]}" if lang == "en" else "、".join(scores)
    return README_TEXT[lang]["counts"].format(**counts["e1-b"], scores=joined)


def readme_followup(lang: str, data: Path = DASHBOARD_DATA) -> str:
    experiments = read_json(data / "experiments.json")["experiments"]
    followup = next(e for e in experiments if e["id"] == "followup")
    rates = {c["id"]: percent(c["metrics"][README_METRIC]["mean"]) for c in followup["cells"]}
    subsets = read_json(data / "cases" / "index.json")["subsets"]
    subset = next(s for s in subsets if s["id"] == "still-missing")

    def span(key: str) -> str:
        counts = [row[key] for row in subset["seeds"]]
        low, high = min(counts), max(counts)
        return str(low) if low == high else f"{low}–{high}"

    return README_TEXT[lang]["followup"].format(
        n=followup["count"], old=rates["old"], new=rates["new"], missing=len(subset["items"]),
        before=span("baseline_exact"), after=span("candidate_exact"),
    )


def readme_quantization(lang: str, data: Path = DASHBOARD_DATA) -> str:
    runs = {row["run"]: row for row in read_json(data / "resources.json")["batch"]}
    f16, q4 = runs["q-ft-f16"], runs["q-ft-q4"]
    return README_TEXT[lang]["quantization"].format(
        n=f16["count"], f16=f16["exact"], q4=q4["exact"],
        large=round(f16["gguf_bytes"] / 2**20), small=round(q4["gguf_bytes"] / 2**20),
    )


def readme_confusion(lang: str, data: Path = DASHBOARD_DATA) -> str:
    confusion = read_json(data / "confusion.json")
    matrix = next(m for m in confusion["matrices"] if m["run"] == "e1-d-s17")
    counts = {(c["row"], c["column"]): c["decisions"] for c in matrix["cells"]}
    lines = [f"| {README_TEXT[lang]['matrix_head']} | " + " | ".join(MATRIX_COLUMNS) + " |", "|---" * (len(MATRIX_COLUMNS) + 1) + "|"]
    lines += [f"| {row} | " + " | ".join(str(counts.get((row, column), "")) for column in MATRIX_COLUMNS) + " |" for row in MATRIX_ROWS]
    return "\n".join(lines)


def readme_loss(lang: str, data: Path = DASHBOARD_DATA) -> str:
    tabs = read_json(data / "training.json")["tabs"]
    e1 = next(tab for tab in tabs if tab["id"] == "e1")
    run = next(run for run in e1["runs"] if run["seed"] == 17)
    text = README_TEXT[lang]
    title = text["loss_title"].format(seed=run["seed"], best=run["best_eval_loss"], step=run["best_step"])
    loss = run["loss"]
    values = ", ".join(f"{p['value']:.4f}" for p in loss)
    return "\n".join(
        [
            "```mermaid",
            "xychart-beta",
            f'    title "{title}"',
            f'    x-axis "{text["loss_x"]}" {loss[0]["step"]} --> {loss[-1]["step"]}',
            f'    y-axis "{text["loss_y"]}"',
            f"    line [{values}]",
            "```",
        ]
    )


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
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8", newline="\n")
    (out / "report.md").write_text(markdown, encoding="utf-8", newline="\n")
    print(markdown)


if __name__ == "__main__":
    main()

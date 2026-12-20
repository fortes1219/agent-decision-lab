import json
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from src.config import ExperimentConfig, load_config
from src.evaluate import Prediction, evaluate, write_predictions
from src.metrics import METRICS
from src.report import build_report, format_values, render_markdown
from src.schemas import Record
from src.split import write_split

E1 = Path(__file__).resolve().parent.parent / "configs" / "experiments" / "e1.yaml"
OUT = json.dumps({"tool_calls": [{"action": "out_of_scope"}]})
ASK = json.dumps({"tool_calls": [{"action": "clarify", "missing": ["company"]}]})
TSMC = json.dumps({"tool_calls": [{"action": "market_data", "company": "台積電", "field": "price"}]}, ensure_ascii=False)
GOLD = [OUT, ASK, TSMC, TSMC]


def config(**changes):
    base = {
        "name": "toy",
        "split": "validation",
        "metrics": ["tool_call_set_exact_match", "argument_exact_match", "json_validity", "false_tool_call_rate"],
        "cells": {
            "A": {"label": "Base, CD off", "runs": ["a"]},
            "C": {"label": "LoRA, CD off", "runs": ["c1", "c2"]},
        },
        "comparisons": [{"baseline": "A", "candidate": "C"}],
        "bootstrap": {"resamples": 200, "seed": 0},
    }
    return ExperimentConfig.model_validate(base | changes)


def make_run(results, data, run_id, outputs, split="validation"):
    run_dir = results / run_id
    ids = [f"va-{n:04d}" for n in range(1, len(outputs) + 1)]
    write_predictions([Prediction(id=i, output=o) for i, o in zip(ids, outputs)], run_dir / "predictions.jsonl")
    evaluate(run_dir, split, data, resamples=20)


@pytest.fixture
def toy(tmp_path):
    data, results = tmp_path / "data", tmp_path / "results"
    records = [
        Record(id=f"va-{n:04d}", group_id="va-g", source="opus-5.5", prompt="問題", completion=c)
        for n, c in enumerate(GOLD, start=1)
    ]
    write_split(records, data / "validation.jsonl")
    make_run(results, data, "a", ["x", "x", "x", "x"])
    make_run(results, data, "c1", GOLD)
    make_run(results, data, "c2", [OUT, TSMC, TSMC, "x"])
    return data, results


def test_e1_config_fixes_cells_seeds_and_comparisons_in_advance():
    e1 = load_config(E1, ExperimentConfig)
    assert e1.split == "test"
    assert set(e1.cells) == {"A", "B", "C", "D"}
    assert [len(e1.cells[c].runs) for c in "ABCD"] == [1, 1, 3, 3]
    assert {(c.baseline, c.candidate) for c in e1.comparisons} >= {("A", "B"), ("B", "D"), ("A", "C"), ("C", "D")}
    assert set(e1.metrics) == set(METRICS)
    assert e1.bootstrap.resamples == 1000
    runs = [run for cell in e1.cells.values() for run in cell.runs]
    assert len(runs) == len(set(runs))


@pytest.mark.parametrize(
    "changes",
    [
        {"comparisons": [{"baseline": "A", "candidate": "Z"}]},
        {"comparisons": [{"baseline": "A", "candidate": "A"}]},
        {"metrics": ["bleu"]},
        {"split": "dev"},
        {"cells": {"A": {"label": "Base", "runs": []}}},
        {"cells": {"A": {"label": "Base", "runs": ["a"]}, "C": {"label": "LoRA", "runs": ["a"]}}},
        {"seeds": 3},
    ],
)
def test_config_rejects_bad_values(changes):
    with pytest.raises(ValidationError):
        config(**changes)


def test_load_config_reads_yaml(tmp_path):
    path = tmp_path / "toy.yaml"
    path.write_text(yaml.safe_dump(config().model_dump()), encoding="utf-8")
    assert load_config(path, ExperimentConfig) == config()


def test_format_values():
    assert format_values([0.5]) == "0.500"
    assert format_values([1.0, 0.5]) == "0.750 ± 0.354"
    assert format_values([None]) == "n/a"
    assert format_values([1.0, None]) == "n/a"


def test_report_tables_and_paired_bootstrap(toy):
    data, results = toy
    report = build_report(config(), results, data)
    assert report["count"] == 4
    exact = report["cells"]["C"]["metrics"]["tool_call_set_exact_match"]
    assert exact["values"] == [1.0, 0.5] and exact["mean"] == 0.75
    assert report["cells"]["A"]["metrics"]["argument_exact_match"]["values"] == [None]
    rows = {row["metric"]: row for row in report["comparisons"]}
    assert rows["json_validity"]["mean_diff"] == pytest.approx(0.875, abs=0.1)
    assert rows["json_validity"]["low"] > 0
    assert rows["argument_exact_match"]["mean_diff"] is None
    markdown = render_markdown(config(), report)
    assert "| tool_call_set_exact_match | 0.000 | 0.750 ± 0.354 |" in markdown
    assert "n/a" in markdown
    assert "invalid output counts as no tool call" in markdown
    assert "not training seed variation" in markdown
    assert "C - A" in markdown


def test_report_refuses_metrics_from_another_split(toy):
    data, results = toy
    metrics = results / "c1" / "metrics.json"
    metrics.write_text(metrics.read_text(encoding="utf-8").replace('"validation"', '"test"'), encoding="utf-8")
    with pytest.raises(ValueError):
        build_report(config(), results, data)


def test_report_needs_every_run(toy):
    data, results = toy
    (results / "c2" / "metrics.json").unlink()
    with pytest.raises(FileNotFoundError):
        build_report(config(), results, data)


@pytest.mark.parametrize(
    ("name", "split", "old_runs"),
    [
        ("followup.yaml", "test_followup", ["fu-old-s17", "fu-old-s42", "fu-old-s1234"]),
        ("followup-regression.yaml", "test", ["e1-d-s17", "e1-d-s42", "e1-d-s1234"]),
    ],
)
def test_followup_configs_compare_old_and_new_adapters(name, split, old_runs):
    e1 = load_config(E1, ExperimentConfig)
    followup = load_config(E1.parent / name, ExperimentConfig)
    assert followup.split == split
    assert followup.cells["old"].runs == old_runs
    assert [run.rsplit("-", 1)[1] for run in followup.cells["new"].runs] == ["s17", "s42", "s1234"]
    assert [(c.baseline, c.candidate) for c in followup.comparisons] == [("old", "new")]
    assert followup.metrics == e1.metrics and followup.bootstrap == e1.bootstrap

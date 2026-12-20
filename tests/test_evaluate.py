import hashlib
import json
import math

import pytest

from src.evaluate import Prediction, evaluate, load_samples, read_predictions, write_predictions
from src.metrics import METRICS
from src.schemas import Record
from src.split import HashMismatchError, write_split

OUT = json.dumps({"tool_calls": [{"action": "out_of_scope"}]})
TSMC = json.dumps({"tool_calls": [{"action": "market_data", "company": "台積電", "field": "price"}]}, ensure_ascii=False)


def gold(split, *completions):
    prefix = {"validation": "va", "test": "te"}[split]
    source = "fable-5.2" if split == "test" else "opus-5.5"
    return [
        Record(id=f"{prefix}-{n:04d}", group_id=f"{prefix}-g", source=source, prompt="問題", completion=completion)
        for n, completion in enumerate(completions, start=1)
    ]


def freeze(directory):
    digest = hashlib.sha256((directory / "test.jsonl").read_bytes()).hexdigest()
    (directory / "test.sha256").write_text(f"{digest}  test.jsonl\n", encoding="utf-8")


@pytest.fixture
def run(tmp_path):
    data, run_dir = tmp_path / "data", tmp_path / "results" / "e1-a"
    write_split(gold("validation", TSMC, OUT), data / "validation.jsonl")
    write_predictions([Prediction(id="va-0002", output="講個笑話吧"), Prediction(id="va-0001", output=TSMC)], run_dir / "predictions.jsonl")
    return data, run_dir


def test_predictions_round_trip(tmp_path):
    path = tmp_path / "predictions.jsonl"
    rows = [Prediction(id="va-0001", output='```json\n{"tool_calls": []}\n```')]
    write_predictions(rows, path)
    assert read_predictions(path) == rows
    path.write_text('{"id": "va-0001", "output": "x", "extra": 1}\n', encoding="utf-8")
    with pytest.raises(ValueError):
        read_predictions(path)


def test_predictions_keep_unicode_line_separators(tmp_path):
    path = tmp_path / "predictions.jsonl"
    rows = [Prediction(id="va-0001", output="a\u2028b\u0085c"), Prediction(id="va-0002", output="d")]
    write_predictions(rows, path)
    assert read_predictions(path) == rows


def test_samples_follow_gold_order(run):
    data, run_dir = run
    samples = load_samples(run_dir, "validation", data)
    assert [s.valid for s in samples] == [True, False]


def test_writes_every_metric_with_intervals(run):
    data, run_dir = run
    result = evaluate(run_dir, "validation", data, resamples=50)
    written = json.loads((run_dir / "metrics.json").read_text(encoding="utf-8"))
    assert written == result
    assert written["split"] == "validation" and written["count"] == 2
    assert set(written["metrics"]) == set(METRICS) == set(written["intervals"])
    assert written["metrics"]["json_validity"] == 0.5
    assert written["metrics"]["tool_call_set_exact_match"] == 0.5
    assert set(written["per_class"]) == {"market_data", "retrieve", "clarify", "out_of_scope"}
    assert written["per_class"]["market_data"] == {"precision": 1.0, "recall": 1.0, "f1": 1.0}


def test_undefined_metric_is_written_as_null(tmp_path):
    data, run_dir = tmp_path / "data", tmp_path / "run"
    write_split(gold("validation", OUT), data / "validation.jsonl")
    write_predictions([Prediction(id="va-0001", output="x")], run_dir / "predictions.jsonl")
    result = evaluate(run_dir, "validation", data, resamples=20)
    assert result["metrics"]["argument_exact_match"] is None
    assert result["intervals"]["argument_exact_match"] == {"low": None, "high": None}
    assert not any(isinstance(v, float) and math.isnan(v) for v in result["metrics"].values())


@pytest.mark.parametrize(
    "ids",
    [["va-0001"], ["va-0001", "va-0002", "va-0003"], ["va-0001", "va-0001"], ["va-0001", "va-0009"]],
)
def test_predictions_must_cover_the_split_one_to_one(run, ids):
    data, run_dir = run
    write_predictions([Prediction(id=i, output=OUT) for i in ids], run_dir / "predictions.jsonl")
    with pytest.raises(ValueError):
        load_samples(run_dir, "validation", data)


def test_test_split_needs_matching_hash(tmp_path):
    data, run_dir = tmp_path / "data", tmp_path / "run"
    write_split(gold("test", OUT), data / "test.jsonl")
    write_predictions([Prediction(id="te-0001", output=OUT)], run_dir / "predictions.jsonl")
    with pytest.raises(HashMismatchError):
        evaluate(run_dir, "test", data, resamples=20)
    assert not (run_dir / "metrics.json").exists()
    freeze(data)
    assert evaluate(run_dir, "test", data, resamples=20)["metrics"]["json_validity"] == 1.0
    (data / "test.jsonl").write_text((data / "test.jsonl").read_text(encoding="utf-8") + "\n", encoding="utf-8")
    with pytest.raises(HashMismatchError):
        evaluate(run_dir, "test", data, resamples=20)

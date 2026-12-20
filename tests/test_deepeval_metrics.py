import importlib.util
import json
import math
import os

import pytest

# Checked without importing: deepeval must be imported first by src.deepeval_metrics, which turns
# its telemetry off before the import.
if importlib.util.find_spec("deepeval") is None:
    pytest.skip("needs deepeval (the train extra)", allow_module_level=True)

from src.deepeval_metrics import DecisionMetric  # noqa: E402

from deepeval.test_case import LLMTestCase  # noqa: E402

from src.evaluate import Prediction, write_predictions  # noqa: E402
from src.metrics import METRICS, Sample  # noqa: E402
from src.schemas import Record  # noqa: E402
from src.split import write_split  # noqa: E402

GOLD = json.dumps({"tool_calls": [{"action": "clarify", "missing": ["company"]}]})
WRONG = json.dumps({"tool_calls": [{"action": "market_data", "company": "台積電", "field": "price"}]}, ensure_ascii=False)


def case(output):
    return LLMTestCase(input="它最近怎樣", actual_output=output, expected_output=GOLD)


def test_telemetry_was_off_when_deepeval_was_imported():
    import sentry_sdk
    from deepeval import telemetry

    assert os.environ["DEEPEVAL_TELEMETRY_OPT_OUT"] == "YES"
    assert telemetry.anonymous_public_ip is None
    assert not sentry_sdk.get_client().is_active()


@pytest.mark.parametrize("output", [GOLD, WRONG, "not json"])
@pytest.mark.parametrize("name", sorted(METRICS))
def test_scores_match_the_pure_functions(name, output):
    expected = METRICS[name]([Sample.from_texts(GOLD, output)])
    metric = DecisionMetric(name)
    score = metric.measure(case(output))
    assert score == expected or (math.isnan(score) and math.isnan(expected))
    assert metric.skipped == math.isnan(expected)


def test_success_follows_the_metric_direction():
    exact = DecisionMetric("tool_call_set_exact_match")
    exact.measure(case(GOLD))
    assert exact.is_successful()
    exact.measure(case(WRONG))
    assert not exact.is_successful()
    false_call = DecisionMetric("false_tool_call_rate")
    false_call.measure(case(WRONG))
    assert false_call.score == 1.0 and not false_call.is_successful()
    false_call.measure(case(GOLD))
    assert false_call.is_successful()


def test_score_run_writes_per_case_scores(tmp_path):
    from src.deepeval_metrics import score_run

    data, run_dir = tmp_path / "data", tmp_path / "results" / "e1-a"
    records = [
        Record(id=f"va-000{n}", group_id="va-g", source="opus-5.5", prompt="問題", completion=GOLD) for n in (1, 2)
    ]
    write_split(records, data / "validation.jsonl")
    write_predictions([Prediction(id="va-0002", output="not json"), Prediction(id="va-0001", output=GOLD)], run_dir / "predictions.jsonl")

    result = score_run(run_dir, "validation", data)

    written = json.loads((run_dir / "deepeval.json").read_text(encoding="utf-8"))
    assert written["telemetry_opt_out"] == "YES" and written["count"] == 2
    assert written["metrics"]["json_validity"] == {
        "scored": 2, "skipped": 0, "pass_rate": 0.5, "mean_score": 0.5, "threshold": 1.0
    }
    # The invalid output has no paired call, so argument_exact_match skips it.
    assert {k: written["metrics"]["argument_exact_match"][k] for k in ("scored", "skipped", "pass_rate")} == {
        "scored": 1, "skipped": 1, "pass_rate": 1.0
    }
    assert result["metrics"]["clarify_recall"]["pass_rate"] == 0.5

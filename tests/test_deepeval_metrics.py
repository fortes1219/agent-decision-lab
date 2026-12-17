import json
import math
import os

import pytest

pytest.importorskip("deepeval")

from deepeval.test_case import LLMTestCase  # noqa: E402

from src.deepeval_metrics import DecisionMetric  # noqa: E402
from src.metrics import METRICS, Sample  # noqa: E402

GOLD = json.dumps({"tool_calls": [{"action": "clarify", "missing": ["company"]}]})
WRONG = json.dumps({"tool_calls": [{"action": "market_data", "company": "台積電", "field": "price"}]}, ensure_ascii=False)


def case(output):
    return LLMTestCase(input="它最近怎樣", actual_output=output, expected_output=GOLD)


def test_telemetry_is_off():
    assert os.environ["DEEPEVAL_TELEMETRY_OPT_OUT"] == "YES"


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

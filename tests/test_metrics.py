import json
import math

import pytest

from src.metrics import (
    METRICS,
    Sample,
    bootstrap,
    compute,
    interval,
    key,
    pair,
    pairing,
    per_class,
)


def mkt(company, field="price"):
    return {"action": "market_data", "company": company, "field": field}


def report(company):
    return {"action": "retrieve", "doc_type": "financial_report", "company": company}


def ask(*missing):
    return {"action": "clarify", "missing": list(missing)}


OUT = {"action": "out_of_scope"}


def text(*calls):
    return json.dumps({"tool_calls": list(calls)}, ensure_ascii=False)


def sample(gold, prediction):
    return Sample.from_texts(text(*gold), prediction)


# Six hand-made samples. The expected values in the tests below are computed by hand.
A = sample([mkt("台積電")], text(mkt("台積電")))
B = sample([mkt("台積電"), report("台積電")], text(mkt("台 積電")))
C = sample([ask("company")], text(mkt("聯發科")))
D = sample([OUT], "not json")
E = sample([mkt("台積電", "volume")], text(mkt("台積電")))
F = sample([ask("company", "metric")], text(ask("metric", "company")))
SIX = [A, B, C, D, E, F]


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("json_validity", 5 / 6),
        ("tool_call_set_exact_match", 2 / 6),
        ("action_accuracy", 4 / 7),
        ("argument_exact_match", 3 / 4),
        ("macro_f1", 8 / 21),
        ("clarify_recall", 1 / 2),
        ("false_tool_call_rate", 1 / 3),
    ],
)
def test_metric_matches_hand_computation(name, expected):
    assert METRICS[name](SIX) == pytest.approx(expected)


def test_per_class_scores():
    scores = per_class(SIX)
    assert scores["market_data"] == pytest.approx({"precision": 3 / 4, "recall": 1.0, "f1": 6 / 7})
    assert scores["retrieve"] == {"precision": 0.0, "recall": 0.0, "f1": 0.0}
    assert scores["clarify"] == pytest.approx({"precision": 1.0, "recall": 1 / 2, "f1": 2 / 3})
    assert scores["out_of_scope"] == {"precision": 0.0, "recall": 0.0, "f1": 0.0}


def test_invalid_prediction_counts_as_no_tool_calls():
    assert not D.valid
    assert D.prediction == ()


@pytest.mark.parametrize(
    "prediction",
    [
        "```json\n" + text(OUT) + "\n```",
        text(OUT, OUT),
        '{"tool_calls": [{"action": "out_of_scope"}',
        text({"action": "buy"}),
    ],
)
def test_non_schema_outputs_are_invalid(prediction):
    assert not sample([OUT], prediction).valid


def test_pairing_prefers_same_company_before_position():
    gold = [mkt("台積電"), mkt("聯發科")]
    pairs_case = [sample(gold, text(mkt("聯發科"), mkt("台積電", "volume")))]
    assert METRICS["action_accuracy"](pairs_case) == 1.0
    assert METRICS["argument_exact_match"](pairs_case) == 0.5


def test_empty_denominator_is_nan():
    assert math.isnan(METRICS["false_tool_call_rate"]([A]))
    assert math.isnan(METRICS["clarify_recall"]([A]))


def test_compute_returns_every_registered_metric():
    assert set(compute(SIX)) == set(METRICS)
    with pytest.raises(KeyError):
        compute(SIX, ["bleu"])


def test_bootstrap_of_identical_runs_is_zero():
    result = bootstrap([SIX], [SIX], METRICS["tool_call_set_exact_match"], resamples=200, seed=7)
    assert result == {"mean_diff": 0.0, "low": 0.0, "high": 0.0, "valid_resamples": 200}


def test_bootstrap_is_reproducible_and_signed():
    right = [sample([mkt("台積電")], text(mkt("台積電")))] * 10 + [sample([OUT], text(OUT))] * 10
    wrong = [sample([mkt("台積電")], "x")] * 10 + [sample([OUT], text(mkt("台積電")))] * 10
    first = bootstrap([wrong], [right], METRICS["tool_call_set_exact_match"], resamples=200, seed=7)
    assert first == bootstrap([wrong], [right], METRICS["tool_call_set_exact_match"], resamples=200, seed=7)
    assert first == {"mean_diff": 1.0, "low": 1.0, "high": 1.0, "valid_resamples": 200}
    mixed = right[:10] + wrong[10:]
    halves = bootstrap([wrong], [mixed], METRICS["tool_call_set_exact_match"], resamples=500, seed=7)
    assert 0.0 < halves["low"] < halves["mean_diff"] < halves["high"] < 1.0
    seeds = bootstrap([wrong], [right, wrong], METRICS["tool_call_set_exact_match"], resamples=50, seed=7)
    assert seeds == {"mean_diff": 0.5, "low": 0.5, "high": 0.5, "valid_resamples": 50}


def test_bootstrap_without_any_defined_resample_is_nan():
    fenced = [sample([mkt("台積電")], "```json\n" + text(mkt("台積電")) + "\n```")] * 5
    result = bootstrap([fenced], [fenced], METRICS["argument_exact_match"], resamples=20, seed=7)
    assert result.pop("valid_resamples") == 0
    assert set(result) == {"mean_diff", "low", "high"}
    assert all(math.isnan(value) for value in result.values())


def test_bootstrap_counts_only_resamples_with_a_denominator():
    # clarify_recall has no denominator in a resample that draws only the out_of_scope item.
    items = [sample([OUT], text(OUT)), sample([ask("company")], text(ask("company")))]
    result = bootstrap([items], [items], METRICS["clarify_recall"], resamples=400, seed=7)
    assert 0 < result["valid_resamples"] < 400


def test_interval_brackets_the_metric():
    right = [sample([OUT], text(OUT))] * 10
    wrong = [sample([OUT], "x")] * 10
    assert interval(right, METRICS["json_validity"], resamples=100, seed=7) == {"low": 1.0, "high": 1.0}
    mixed = interval(right + wrong, METRICS["json_validity"], resamples=300, seed=7)
    assert 0.0 < mixed["low"] < 0.5 < mixed["high"] < 1.0
    fenced = interval(wrong, METRICS["argument_exact_match"], resamples=20, seed=7)
    assert math.isnan(fenced["low"]) and math.isnan(fenced["high"])


def test_pairing_names_the_rule_behind_each_pair_and_keeps_the_leftovers():
    gold = B.gold + (key(ask("company")),)
    predicted = (key(report("台積電")), key(mkt("鴻海")), key(OUT), key(ask("metric")))
    result = pairing(gold, predicted)
    # clarify has no company on either side, so it pairs under the first rule.
    assert result.rules == ["action_and_company", "action_and_company", "action"]
    assert result.pairs == pair(gold, predicted)
    assert result.missed == [] and result.extra == [key(OUT)]
    leftover = pairing((key(mkt("台積電")), key(OUT)), (key(report("鴻海")),))
    assert leftover.rules == ["position"] and leftover.missed == [key(OUT)]
    assert pairing(gold, ()).missed == list(gold)


def test_bootstrap_needs_aligned_runs():
    with pytest.raises(ValueError):
        bootstrap([SIX], [SIX[:3]], METRICS["json_validity"])

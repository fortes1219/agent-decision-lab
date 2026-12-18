"""Deterministic decision metrics. Gold labels are the reference; no LLM judge.

Before comparing, a tool call becomes a key: its action plus its parameters, with `company`
normalized by NFKC and removing whitespace, and `missing` treated as a set. A prediction that does
not parse or fails the schema counts as having no tool calls.
"""

import math
import random
import unicodedata
from collections import Counter
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from functools import cached_property

from pydantic import ValidationError

from src.schemas import ACTION_MODELS, Decision

ACTIONS = tuple(ACTION_MODELS)
EXECUTING = {"market_data", "retrieve"}
NON_EXECUTING = {"clarify", "out_of_scope"}

Key = tuple[str, tuple[tuple[str, object], ...]]


def normalize_company(company: str) -> str:
    return "".join(unicodedata.normalize("NFKC", company).split())


def key(call: dict) -> Key:
    params = dict(call)
    action = params.pop("action")
    if params.get("company") is not None:
        params["company"] = normalize_company(params["company"])
    if "missing" in params:
        params["missing"] = tuple(sorted(params["missing"]))
    return action, tuple(sorted(params.items()))


def company_of(call: Key) -> object:
    return dict(call[1]).get("company")


def parse(text: str) -> Decision | None:
    try:
        return Decision.model_validate_json(text)
    except ValidationError:
        return None


@dataclass(frozen=True)
class Sample:
    gold: tuple[Key, ...]
    prediction: tuple[Key, ...]
    valid: bool

    @classmethod
    def from_texts(cls, gold_completion: str, prediction_text: str) -> "Sample":
        gold = Decision.model_validate_json(gold_completion)
        predicted = parse(prediction_text)
        calls = predicted.model_dump(mode="json")["tool_calls"] if predicted else []
        return cls(
            gold=tuple(key(call) for call in gold.model_dump(mode="json")["tool_calls"]),
            prediction=tuple(key(call) for call in calls),
            valid=predicted is not None,
        )

    # Bootstrap scores the same sample thousands of times; pair and count it once.
    @cached_property
    def pairs(self) -> list[tuple[Key, Key]]:
        return pair(self.gold, self.prediction)

    @cached_property
    def gold_actions(self) -> Counter:
        return actions(self.gold)

    @cached_property
    def predicted_actions(self) -> Counter:
        return actions(self.prediction)


def ratio(numerator: float, denominator: float) -> float:
    return numerator / denominator if denominator else math.nan


# Pairing order for action accuracy and argument exact match: same action and company, then same
# action, then same company; whatever is left pairs by position.
PAIRING_RULES: tuple[Callable[[Key, Key], bool], ...] = (
    lambda g, p: g[0] == p[0] and company_of(g) == company_of(p),
    lambda g, p: g[0] == p[0],
    lambda g, p: company_of(g) is not None and company_of(g) == company_of(p),
)


PAIRING_RULE_NAMES = ("action_and_company", "action", "company", "position")


@dataclass(frozen=True)
class Pairing:
    """Pairs in the order they were made, the name of the rule behind each, and what is left over."""

    pairs: list[tuple[Key, Key]]
    rules: list[str]
    missed: list[Key]
    extra: list[Key]


def pairing(gold: Sequence[Key], prediction: Sequence[Key]) -> Pairing:
    gold_left, predicted_left = list(gold), list(prediction)
    pairs, rules = [], []
    for name, rule in zip(PAIRING_RULE_NAMES, PAIRING_RULES):
        for g in list(gold_left):
            match = next((p for p in predicted_left if rule(g, p)), None)
            if match is None:
                continue
            pairs.append((g, match))
            rules.append(name)
            gold_left.remove(g)
            predicted_left.remove(match)
    by_position = list(zip(gold_left, predicted_left))
    left = len(by_position)
    return Pairing(
        pairs=pairs + by_position,
        rules=rules + ["position"] * left,
        missed=gold_left[left:],
        extra=predicted_left[left:],
    )


def pair(gold: Sequence[Key], prediction: Sequence[Key]) -> list[tuple[Key, Key]]:
    return pairing(gold, prediction).pairs


def actions(calls: Sequence[Key]) -> Counter:
    return Counter(call[0] for call in calls)


def json_validity(samples: Sequence[Sample]) -> float:
    return ratio(sum(s.valid for s in samples), len(samples))


def tool_call_set_exact_match(samples: Sequence[Sample]) -> float:
    return ratio(sum(Counter(s.gold) == Counter(s.prediction) for s in samples), len(samples))


def action_accuracy(samples: Sequence[Sample]) -> float:
    same = sum(g[0] == p[0] for s in samples for g, p in s.pairs)
    return ratio(same, sum(max(len(s.gold), len(s.prediction)) for s in samples))


def argument_exact_match(samples: Sequence[Sample]) -> float:
    pairs = [(g, p) for s in samples for g, p in s.pairs if g[0] == p[0]]
    return ratio(sum(g == p for g, p in pairs), len(pairs))


def per_class(samples: Sequence[Sample]) -> dict[str, dict[str, float]]:
    scores = {}
    for action in ACTIONS:
        gold = [s.gold_actions[action] for s in samples]
        predicted = [s.predicted_actions[action] for s in samples]
        hits = sum(min(g, p) for g, p in zip(gold, predicted))
        precision = hits / sum(predicted) if sum(predicted) else 0.0
        recall = hits / sum(gold) if sum(gold) else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        scores[action] = {"precision": precision, "recall": recall, "f1": f1}
    return scores


def macro_f1(samples: Sequence[Sample]) -> float:
    return sum(score["f1"] for score in per_class(samples).values()) / len(ACTIONS)


def clarify_recall(samples: Sequence[Sample]) -> float:
    hits = sum(min(s.gold_actions["clarify"], s.predicted_actions["clarify"]) for s in samples)
    return ratio(hits, sum(s.gold_actions["clarify"] for s in samples))


def false_tool_call_rate(samples: Sequence[Sample]) -> float:
    eligible = [s for s in samples if s.gold_actions.keys() <= NON_EXECUTING]
    return ratio(sum(bool(s.predicted_actions.keys() & EXECUTING) for s in eligible), len(eligible))


METRICS: dict[str, Callable[[Sequence[Sample]], float]] = {
    "json_validity": json_validity,
    "tool_call_set_exact_match": tool_call_set_exact_match,
    "action_accuracy": action_accuracy,
    "argument_exact_match": argument_exact_match,
    "macro_f1": macro_f1,
    "clarify_recall": clarify_recall,
    "false_tool_call_rate": false_tool_call_rate,
}


def compute(samples: Sequence[Sample], names: Sequence[str] | None = None) -> dict[str, float]:
    return {name: METRICS[name](samples) for name in (names or METRICS)}


def percentile(sorted_values: Sequence[float], fraction: float) -> float:
    position = fraction * (len(sorted_values) - 1)
    low = math.floor(position)
    high = min(low + 1, len(sorted_values) - 1)
    return sorted_values[low] + (sorted_values[high] - sorted_values[low]) * (position - low)


def mean(values: Sequence[float]) -> float:
    return sum(values) / len(values)


def resampled_indices(count: int, resamples: int, seed: int) -> list[list[int]]:
    rng = random.Random(seed)
    return [[rng.randrange(count) for _ in range(count)] for _ in range(resamples)]


def spread(values: Sequence[float]) -> tuple[float, float, float]:
    """Mean, 2.5th and 97.5th percentile of the values that are not NaN; all NaN if none is left."""
    kept = sorted(value for value in values if not math.isnan(value))
    if not kept:
        return math.nan, math.nan, math.nan
    return mean(kept), percentile(kept, 0.025), percentile(kept, 0.975)


def interval(
    samples: Sequence[Sample],
    metric: Callable[[Sequence[Sample]], float],
    resamples: int = 1000,
    seed: int = 0,
) -> dict[str, float]:
    """95% bootstrap interval of one run's metric."""
    values = [metric([samples[i] for i in picks]) for picks in resampled_indices(len(samples), resamples, seed)]
    _, low, high = spread(values)
    return {"low": low, "high": high}


def bootstrap(
    baseline_runs: Sequence[Sequence[Sample]],
    candidate_runs: Sequence[Sequence[Sample]],
    metric: Callable[[Sequence[Sample]], float],
    resamples: int = 1000,
    seed: int = 0,
) -> dict[str, float]:
    """Paired bootstrap of the candidate minus the baseline.

    Each side is one or more runs (for example one per training seed) over the same items in the
    same order. Every resample draws one set of item indices and applies it to every run; a side's
    value is the mean of the metric over its runs. Resamples where the metric has no denominator
    are skipped and valid_resamples counts the rest; if none is left, the three values are NaN.
    """
    count = len(baseline_runs[0])
    if any(len(run) != count for run in [*baseline_runs, *candidate_runs]):
        raise ValueError("paired bootstrap needs runs over the same items")
    diffs = [
        mean([metric([run[i] for i in picks]) for run in candidate_runs])
        - mean([metric([run[i] for i in picks]) for run in baseline_runs])
        for picks in resampled_indices(count, resamples, seed)
    ]
    mean_diff, low, high = spread(diffs)
    valid = sum(not math.isnan(diff) for diff in diffs)
    return {"mean_diff": mean_diff, "low": low, "high": high, "valid_resamples": valid}

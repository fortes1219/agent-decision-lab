"""One run's output on one item: whether it is right, why not, and where its decisions land in the matrix.

Scoring goes through src.metrics (the same normalization and pairing order as the metrics), so the
dashboard and metrics.json cannot disagree on what counts as a match.
"""

import json
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from functools import cached_property

from src.metrics import (
    EXECUTING,
    NON_EXECUTING,
    Key,
    Pairing,
    Sample,
    company_of,
    pairing,
)
from src.schemas import Record

SUMMARY_CHARS = 60


@dataclass(frozen=True)
class Scored:
    record: Record
    output: str

    @cached_property
    def sample(self) -> Sample:
        return Sample.from_texts(self.record.completion, self.output)

    @cached_property
    def pairing(self) -> Pairing:
        return pairing(self.sample.gold, self.sample.prediction)

    @cached_property
    def syntax_ok(self) -> bool:
        try:
            json.loads(self.output)
        except json.JSONDecodeError:
            return False
        return True

    @property
    def valid(self) -> bool:
        return self.sample.valid

    @property
    def exact(self) -> bool:
        return Counter(self.sample.gold) == Counter(self.sample.prediction)

    @property
    def asked(self) -> bool:
        return self.sample.predicted_actions["clarify"] > 0

    @property
    def false_call(self) -> bool | None:
        """Whether it picked a market or document tool where the gold has only clarify or out_of_scope;
        None where the gold has an executing call, so false_tool_call_rate does not apply."""
        if not self.sample.gold_actions.keys() <= NON_EXECUTING:
            return None
        return bool(self.sample.predicted_actions.keys() & EXECUTING)


def call_of(key: Key) -> dict:
    action, params = key
    call = {"action": action} | dict(params)
    if "missing" in call:
        call["missing"] = list(call["missing"])
    return call


def different_fields(gold: Key, prediction: Key) -> list[str]:
    g, p = call_of(gold), call_of(prediction)
    return sorted(name for name in g.keys() | p.keys() if g.get(name) != p.get(name))


def kind_of(record: Record) -> str:
    actions = [call["action"] for call in json.loads(record.completion)["tool_calls"]]
    if len(actions) > 1:
        return "multi"
    return {"market_data": "single", "retrieve": "single", "clarify": "clarify", "out_of_scope": "out_of_scope"}[actions[0]]


def gold_actions(record: Record) -> list[str]:
    return [call["action"] for call in json.loads(record.completion)["tool_calls"]]


def summary(prompt: str) -> str:
    flat = " ".join(prompt.split())
    return flat if len(flat) <= SUMMARY_CHARS else flat[:SUMMARY_CHARS] + "…"


# Error tags: each is a predicate on a scored output that is not an exact match.
def pair_tag(test: Callable[[Key, Key], bool]) -> Callable[[Scored], bool]:
    return lambda s: any(test(g, p) for g, p in s.pairing.pairs)


def same_action(g: Key, p: Key) -> bool:
    return g[0] == p[0]


def other_params(g: Key, p: Key) -> bool:
    return [f for f in different_fields(g, p) if f != "company"] != []


TAGS: dict[str, Callable[[Scored], bool]] = {
    "clarify_timing": lambda s: (s.sample.gold_actions["clarify"] > 0) != s.asked,
    "action": pair_tag(lambda g, p: not same_action(g, p)),
    "company": pair_tag(lambda g, p: same_action(g, p) and company_of(g) != company_of(p)),
    "other_params": pair_tag(lambda g, p: same_action(g, p) and other_params(g, p)),
    "missed": lambda s: bool(s.pairing.missed),
    "extra": lambda s: bool(s.pairing.extra),
}


def tags(s: Scored) -> list[str]:
    """Why an output is not an exact match. An invalid output is only a format error."""
    if s.exact:
        return []
    if not s.valid:
        return ["format"]
    return [name for name, test in TAGS.items() if test(s)]


def cells(s: Scored) -> list[tuple[str, str]]:
    """(gold row, predicted column) of each decision. An invalid output puts every gold call under
    format_error, not under missed."""
    if not s.valid:
        return [(g[0], "format_error") for g in s.sample.gold]
    p = s.pairing
    return [(g[0], q[0]) for g, q in p.pairs] + [(g[0], "missed") for g in p.missed] + [("extra", q[0]) for q in p.extra]


def argument_mismatches(s: Scored) -> list[str]:
    """Actions of the diagonal pairs whose arguments differ."""
    if not s.valid:
        return []
    return [g[0] for g, p in s.pairing.pairs if same_action(g, p) and g != p]


def pair_details(s: Scored) -> list[dict]:
    if not s.valid:
        return [{"rule": "format_error", "gold": call_of(g), "prediction": None, "different_fields": []} for g in s.sample.gold]
    p = s.pairing
    paired = [
        {"rule": rule, "gold": call_of(g), "prediction": call_of(q), "different_fields": different_fields(g, q)}
        for (g, q), rule in zip(p.pairs, p.rules)
    ]
    missed = [{"rule": "missed", "gold": call_of(g), "prediction": None, "different_fields": []} for g in p.missed]
    extra = [{"rule": "extra", "gold": None, "prediction": call_of(q), "different_fields": []} for q in p.extra]
    return paired + missed + extra


STATUS = {
    (True, False): "regressed",
    (False, True): "improved",
    (True, True): "both_right",
    (False, False): "both_wrong",
}


def status(baseline: Scored, candidate: Scored) -> str:
    return STATUS[(baseline.exact, candidate.exact)]

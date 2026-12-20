"""Graph state: one turn's question, calls and results, plus the conversation history."""

import json
import operator
from typing import Annotated, Literal, TypedDict

Outcome = Literal["answered", "invalid_output", "gave_up"]


def per_turn(current: list | None, update: list | None) -> list:
    """None starts a new turn with an empty list; a list is appended to this turn's items."""
    if update is None:
        return []
    return [*(current or []), *update]


class Result(TypedDict):
    call: dict
    ok: bool
    text: str


class Exchange(TypedDict):
    question: str
    reply: str


class AgentState(TypedDict):
    question: str
    calls: list[dict]
    done: Annotated[list[str], per_turn]
    results: Annotated[list[Result], per_turn]
    rounds: int
    outcome: Outcome
    reply: str
    history: Annotated[list[Exchange], operator.add]


def new_turn(question: str) -> dict:
    """Graph input for a new question: clears every per-turn field and keeps the history."""
    return {
        "question": question,
        "calls": [],
        "done": None,
        "results": None,
        "rounds": 0,
        "outcome": "answered",
        "reply": "",
    }


def call_key(call: dict) -> str:
    """Identifies a tool call, so a call already run this turn is not run again."""
    return json.dumps(call, sort_keys=True, ensure_ascii=False)


def with_supplement(question: str, answer: str) -> str:
    """The question the decider sees after the user answers a clarifying question."""
    return f"{question}\n補充：{answer}"

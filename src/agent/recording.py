"""Which behavior a recorded run shows, and whether the recording is sound.

The functions read events from a Recorder or from an exported trace file: anything with the fields
of src.agent.trace.Event. The recording script uses them to pick a run; the dashboard export uses
them to reject a trace that does not show what it claims.
"""

from collections import defaultdict
from collections.abc import Callable
from typing import get_args

from src.agent.graph import MAX_ATTEMPTS, MAX_CLARIFY_ROUNDS
from src.agent.state import with_supplement
from src.agent.trace import Behavior, EventType


def of(events: list, type: EventType) -> list:
    return [event for event in events if event.type == type]


def overlap(a, b) -> bool:
    return a.start_ms < b.end_ms and b.start_ms < a.end_ms


def attempts_by_branch(events: list) -> dict[str, list]:
    branches: defaultdict[str, list] = defaultdict(list)
    for event in of(events, "tool_attempt"):
        branches[event.branch].append(event)
    return branches


def ended(events: list, outcome: str) -> bool:
    ends = of(events, "end")
    return bool(ends) and ends[-1].data["outcome"] == outcome


def shows_parallel(events: list) -> bool:
    done = [event for event in of(events, "tool_attempt") if event.data["ok"]]
    pairs = [(a, b) for i, a in enumerate(done) for b in done[i + 1 :] if a.branch != b.branch]
    return ended(events, "answered") and any(overlap(a, b) for a, b in pairs)


def shows_clarify_resume(events: list) -> bool:
    decisions = of(events, "decision")
    first = decisions[0].data if decisions else {}
    return (
        ended(events, "answered")
        and bool(first.get("dispatch"))
        and first.get("then") == "clarify"
        and bool(of(events, "pause") and of(events, "resume") and of(events, "skip"))
    )


def shows_retry(events: list) -> bool:
    recovered = [
        tries for tries in attempts_by_branch(events).values()
        if len(tries) > 1 and not tries[0].data["ok"] and tries[-1].data["ok"]
    ]
    return ended(events, "answered") and bool(recovered)


def shows_gave_up(events: list) -> bool:
    return len(of(events, "pause")) == MAX_CLARIFY_ROUNDS and ended(events, "gave_up")


def shows_retry_exhausted(events: list) -> bool:
    branches = attempts_by_branch(events).values()
    exhausted = [tries for tries in branches if len(tries) == MAX_ATTEMPTS and not any(t.data["ok"] for t in tries)]
    kept = [tries for tries in branches if tries[-1].data["ok"]]
    return ended(events, "answered") and bool(exhausted) and bool(kept) and bool(of(events, "node"))


BEHAVIORS: dict[Behavior, Callable[[list], bool]] = {
    "parallel": shows_parallel,
    "clarify_resume": shows_clarify_resume,
    "retry": shows_retry,
    "gave_up": shows_gave_up,
    "retry_exhausted": shows_retry_exhausted,
}


def problems(events: list) -> list[str]:
    """What makes a recording contradict itself or the agent's limits; empty when it is sound."""
    found = []
    if [event.seq for event in events] != list(range(len(events))):
        found.append("events are not numbered 0, 1, 2, ... in order")
    found += [f"event {e.seq} ends before it starts" for e in events if e.end_ms < e.start_ms]
    found += [f"event {e.seq} has unknown type {e.type!r}" for e in events if e.type not in get_args(EventType)]
    found += [
        f"branch {branch} ran {len(tries)} times, over {MAX_ATTEMPTS}"
        for branch, tries in attempts_by_branch(events).items() if len(tries) > MAX_ATTEMPTS
    ]
    if len(of(events, "pause")) > MAX_CLARIFY_ROUNDS:
        found.append(f"asked back {len(of(events, 'pause'))} times, over {MAX_CLARIFY_ROUNDS}")
    if not of(events, "end") or events[-1].type != "end":
        found.append("the last event is not the end of the turn")
    return found


def texts_of(question: str, supplements: list[str]) -> list[str]:
    """What the decider sees in one conversation: the question, then the question with each
    supplement added, as the clarify node writes it."""
    seen = [question]
    for supplement in supplements:
        seen.append(with_supplement(seen[-1], supplement))
    return seen

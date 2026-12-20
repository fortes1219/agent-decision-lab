"""What the agent did, written while it runs.

The graph calls the recorder from inside its nodes; the recorder only appends events and never
changes what a node returns. Times are milliseconds from when the recorder was made, read with
time.perf_counter. Tool nodes run in parallel threads, so appends take a lock.
"""

import threading
import time
from collections import defaultdict
from contextlib import contextmanager
from typing import Literal

from pydantic import BaseModel, JsonValue

EventType = Literal["node", "decision", "tool_attempt", "skip", "pause", "resume", "end"]
Behavior = Literal["parallel", "clarify_resume", "retry", "gave_up", "retry_exhausted"]


class Event(BaseModel):
    seq: int
    type: EventType
    node: str
    branch: str | None = None
    attempt: int | None = None
    start_ms: float
    end_ms: float
    data: dict[str, JsonValue]


class Recorder:
    def __init__(self) -> None:
        self.began = time.perf_counter()
        self.events: list[Event] = []
        self.lock = threading.Lock()
        self.attempts: defaultdict[str, list[Event]] = defaultdict(list)

    def now(self) -> float:
        return (time.perf_counter() - self.began) * 1000

    def add(self, type: EventType, node: str, start_ms: float, data: dict, branch: str | None = None,
            attempt: int | None = None) -> Event:
        end_ms = self.now()
        with self.lock:
            event = Event(seq=len(self.events), type=type, node=node, branch=branch, attempt=attempt,
                          start_ms=start_ms, end_ms=end_ms, data=data)
            self.events.append(event)
        return event

    @contextmanager
    def span(self, type: EventType, node: str, **data):
        """An event covering the block; the block may add to its data."""
        start = self.now()
        try:
            yield data
        finally:
            self.add(type, node, start, data)

    def point(self, type: EventType, node: str, branch: str | None = None, **data) -> None:
        self.add(type, node, self.now(), data, branch=branch)

    @contextmanager
    def attempt(self, node: str, branch: str, **data):
        """One try of a tool call. Records the error type if the try raises, and how long the agent
        waited since the previous try of the same call ended."""
        start = self.now()
        with self.lock:
            previous = self.attempts[branch]
            number = len(previous) + 1
            if previous:
                data["waited_ms"] = start - previous[-1].end_ms
        try:
            yield data
            data["ok"] = True
        except Exception as error:
            data |= {"ok": False, "error": type(error).__name__}
            raise
        finally:
            event = self.add("tool_attempt", node, start, data, branch=branch, attempt=number)
            with self.lock:
                self.attempts[branch].append(event)


class NoRecorder(Recorder):
    """The default: keeps nothing."""

    def add(self, type, node, start_ms, data, branch=None, attempt=None):
        return None

    @contextmanager
    def attempt(self, node: str, branch: str, **data):
        yield data


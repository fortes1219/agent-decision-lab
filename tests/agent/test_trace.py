import pytest
from langgraph.checkpoint.memory import InMemorySaver

from src.agent.graph import MAX_ATTEMPTS, MAX_CLARIFY_ROUNDS, build_graph, send
from src.agent.recording import BEHAVIORS, of, problems
from src.agent.state import call_key
from src.agent.tools import FakeTools, TransientToolError
from src.agent.trace import Recorder
from tests.agent.test_graph import (
    ASK_COMPANY,
    MARKET_NEWS,
    TSMC_PRICE,
    Scripted,
    decision,
)

RETRY_INTERVAL = 0.05

# (decider rules, tool failures, messages): each one a whole conversation.
SCENARIOS = {
    "parallel": ([("", decision(TSMC_PRICE, MARKET_NEWS))], {}, ["台積電股價和大盤新聞"]),
    "clarify_resume": (
        [("補充：台積電", decision(MARKET_NEWS, TSMC_PRICE)), ("", decision(MARKET_NEWS, ASK_COMPANY))],
        {},
        ["大盤新聞，還有它的股價", "台積電"],
    ),
    "retry": ([("", decision(TSMC_PRICE))], {"market_data": [TransientToolError()]}, ["台積電股價"]),
    "retry_exhausted": (
        [("", decision(TSMC_PRICE, MARKET_NEWS))],
        {"market_data": [TransientToolError()] * MAX_ATTEMPTS},
        ["台積電股價和大盤新聞"],
    ),
    "gave_up": ([("", decision(ASK_COMPANY))], {}, ["它呢", "不知道", "還是不知道"]),
}


def run(name: str, trace: Recorder | None, delays: dict[str, float] | None = None):
    rules, failures, messages = SCENARIOS[name]
    tools = FakeTools({tool: list(errors) for tool, errors in failures.items()}, delays)
    graph = build_graph(Scripted(*rules), tools, InMemorySaver(), retry_interval=RETRY_INTERVAL, trace=trace)
    answers = [send(graph, "t", message) for message in messages]
    return answers, tools


@pytest.mark.parametrize("name", SCENARIOS)
def test_recording_changes_no_node_order_tool_call_or_reply(name):
    plain, plain_tools = run(name, None)
    recorded, recorded_tools = run(name, Recorder())
    assert [(a.text, a.waiting, sorted(a.steps)) for a in recorded] == [(a.text, a.waiting, sorted(a.steps)) for a in plain]
    assert [a.steps[0] for a in recorded] == [a.steps[0] for a in plain]
    assert recorded_tools.calls == plain_tools.calls


@pytest.mark.parametrize("name", SCENARIOS)
def test_events_are_numbered_in_order_and_each_ends_after_it_starts(name):
    trace = Recorder()
    run(name, trace)
    assert [event.seq for event in trace.events] == list(range(len(trace.events)))
    assert all(0 <= event.start_ms <= event.end_ms for event in trace.events)
    assert of(trace.events, "end")[-1].seq == trace.events[-1].seq


def test_parallel_calls_overlap_in_time_and_end_in_one_reply():
    trace = Recorder()
    answers, _ = run("parallel", trace, delays={"market_data": 0.2, "retrieve": 0.2})
    first, second = of(trace.events, "tool_attempt")
    assert {first.branch, second.branch} == {call_key(TSMC_PRICE), call_key(MARKET_NEWS)}
    assert first.start_ms < second.end_ms and second.start_ms < first.end_ms
    assert of(trace.events, "decision")[0].data["dispatch"] == ["market_data", "retrieve"]
    assert "台積電 股價：" in answers[-1].text and "整體市場 新聞" in answers[-1].text


def test_clarify_records_the_pause_the_answer_and_the_call_it_skips():
    trace = Recorder()
    run("clarify_resume", trace)
    pause, = of(trace.events, "pause")
    resume, = of(trace.events, "resume")
    skip, = of(trace.events, "skip")
    assert pause.data["missing"] == ["company"]
    assert pause.data["done"] == [call_key(MARKET_NEWS)]
    assert resume.data["answer"] == "台積電"
    assert resume.data["question_after"] == "大盤新聞，還有它的股價\n補充：台積電"
    assert skip.branch == call_key(MARKET_NEWS) and skip.data["reason"] == "already_run_this_turn"
    assert pause.seq < resume.seq < skip.seq
    assert [e.data["call"]["action"] for e in of(trace.events, "tool_attempt")] == ["retrieve", "market_data"]


def test_retry_records_each_attempt_its_error_and_the_wait():
    trace = Recorder()
    run("retry", trace)
    failed, succeeded = of(trace.events, "tool_attempt")
    assert (failed.attempt, failed.data["ok"], failed.data["error"]) == (1, False, "TransientToolError")
    assert (succeeded.attempt, succeeded.data["ok"]) == (2, True)
    assert succeeded.data["waited_ms"] >= RETRY_INTERVAL * 1000 * 0.9


def test_exhausted_retries_stop_at_the_limit_and_record_the_failure():
    trace = Recorder()
    run("retry_exhausted", trace)
    attempts = [e for e in of(trace.events, "tool_attempt") if e.branch == call_key(TSMC_PRICE)]
    assert [e.attempt for e in attempts] == list(range(1, MAX_ATTEMPTS + 1))
    handled, = of(trace.events, "node")
    assert (handled.branch, handled.data["handled"]) == (call_key(TSMC_PRICE), "failure_recorded")
    end, = of(trace.events, "end")
    assert [r["ok"] for r in end.data["results"]].count(False) == 1


def test_gave_up_records_every_question_and_the_reason():
    trace = Recorder()
    run("gave_up", trace)
    assert len(of(trace.events, "pause")) == MAX_CLARIFY_ROUNDS
    assert [e.data["answer"] for e in of(trace.events, "resume")] == ["不知道", "還是不知道"]
    limit, = of(trace.events, "node")
    assert limit.data == {"rounds": MAX_CLARIFY_ROUNDS, "limit": MAX_CLARIFY_ROUNDS, "goto": "respond"}
    assert of(trace.events, "end")[0].data["outcome"] == "gave_up"


@pytest.mark.parametrize("name", SCENARIOS)
def test_each_scenario_shows_its_behavior_and_is_sound(name):
    trace = Recorder()
    run(name, trace, delays={"market_data": 0.1, "retrieve": 0.1})
    assert BEHAVIORS[name](trace.events)
    assert problems(trace.events) == []


def test_a_single_call_is_not_parallel_and_a_clean_run_is_not_a_retry():
    trace = Recorder()
    run("retry", trace)
    assert not BEHAVIORS["parallel"](trace.events)
    clean = Recorder()
    run("parallel", clean)
    assert not BEHAVIORS["retry"](clean.events)
    assert not BEHAVIORS["gave_up"](clean.events)


def test_problems_name_broken_order_times_and_limits():
    trace = Recorder()
    run("retry", trace)
    events = [e.model_copy() for e in trace.events]
    events[0] = events[0].model_copy(update={"end_ms": events[0].start_ms - 1})
    events[1] = events[1].model_copy(update={"seq": 7})
    extra = [e.model_copy(update={"seq": len(events) + i}) for i, e in enumerate(of(trace.events, "tool_attempt") * 2)]
    found = problems([*events, *extra])
    assert "events are not numbered 0, 1, 2, ... in order" in found
    assert "event 0 ends before it starts" in found
    assert any(f"over {MAX_ATTEMPTS}" in p for p in found)
    assert "the last event is not the end of the turn" in found

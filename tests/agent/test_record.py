"""The recording script's flow, with the keyword decider standing in for the model. These runs only
test the script; recordings for the dashboard come from the model."""

from scripts.record_traces import Candidate, Segment, TracesConfig, record
from src.agent.deciders import RuleDecider
from src.dashboard import contract as K

ENV = {"commit": "0" * 40, "model": "test.gguf", "model_sha256": "0" * 64, "backend": "test", "threads": 1}


def config(*segments: Segment) -> TracesConfig:
    return TracesConfig(model="test.gguf", threads=1, retry_interval_s=0, segments=list(segments))


def segment(behavior: str, *candidates: Candidate, **tools) -> Segment:
    return Segment(trace_id=behavior, title=behavior, behavior=behavior, tool_delays_s=tools.get("delays", {}),
                   tool_errors=tools.get("errors", {}), candidates=list(candidates))


def test_tries_candidates_in_order_and_keeps_the_first_that_shows_the_behavior():
    s = segment(
        "parallel",
        Candidate(question="講個笑話", supplements=[]),
        Candidate(question="台積電股價和新聞", supplements=[]),
        delays={"market_data": 0.1, "retrieve": 0.1},
    )
    trace = record(s, RuleDecider(), config(s), ENV)
    assert trace["recording"]["questions_tried"] == 2
    assert trace["recording"]["questions"] == ["講個笑話", "台積電股價和新聞"]
    K.Trace.model_validate(trace)


def test_answers_with_supplements_while_the_agent_asks():
    s = segment("gave_up", Candidate(question="股價多少", supplements=["不知道", "還是不知道"]))
    trace = record(s, RuleDecider(), config(s), ENV)
    assert trace["recording"]["supplements"] == ["不知道", "還是不知道"]
    assert trace["events"][-1]["data"]["outcome"] == "gave_up"


def test_scheduled_errors_come_from_the_config():
    s = segment("retry", Candidate(question="台積電股價", supplements=[]), errors={"market_data": ["TransientToolError"]})
    trace = record(s, RuleDecider(), config(s), ENV)
    attempts = [e for e in trace["events"] if e["type"] == "tool_attempt"]
    assert [(e["attempt"], e["data"]["ok"]) for e in attempts] == [(1, False), (2, True)]


def test_returns_nothing_when_no_candidate_shows_the_behavior():
    s = segment("parallel", Candidate(question="台積電股價", supplements=[]))
    assert record(s, RuleDecider(), config(s), ENV) is None

"""Exporting recorded agent runs. The recordings here use scripted decisions; they test the export,
not the model."""

import json
import shutil

import pytest

from scripts.record_traces import Candidate, Segment, TracesConfig, record
from src.dashboard.sources import SourceError
from src.dashboard.traces import TRACES
from tests.agent.test_graph import (
    ASK_COMPANY,
    MARKET_NEWS,
    TSMC_PRICE,
    Scripted,
    decision,
)
from tests.dashboard.fixture import export, make_root
from tests.dashboard.test_export import doc

ENV = {"commit": "0" * 40, "model": "test.gguf", "model_sha256": "0" * 64, "backend": "test", "threads": 1}
DELAYS = {"market_data": 0.05, "retrieve": 0.05}

# trace id: (behavior, decider rules, question, supplements, tool errors)
RUNS = {
    "parallel": ("parallel", [("", decision(TSMC_PRICE, MARKET_NEWS))], "台積電股價和大盤新聞", [], {}),
    "clarify-resume": (
        "clarify_resume",
        [("補充：台積電", decision(MARKET_NEWS, TSMC_PRICE)), ("", decision(MARKET_NEWS, ASK_COMPANY))],
        "大盤新聞，還有它的股價",
        ["台積電"],
        {},
    ),
    "retry": ("retry", [("", decision(TSMC_PRICE))], "台積電股價", [], {"market_data": ["TransientToolError"]}),
    "gave-up": ("gave_up", [("", decision(ASK_COMPANY))], "它呢", ["不知道", "還是不知道"], {}),
}


def recorded() -> dict[str, dict]:
    traces = {}
    for trace_id, (behavior, rules, question, supplements, errors) in RUNS.items():
        segment = Segment(trace_id=trace_id, title=trace_id, behavior=behavior, tool_delays_s=DELAYS, tool_errors=errors,
                          candidates=[Candidate(question=question, supplements=supplements)])
        config = TracesConfig(model="test.gguf", threads=1, retry_interval_s=0, segments=[segment])
        traces[trace_id] = record(segment, Scripted(*rules), config, ENV)
        assert traces[trace_id] is not None, trace_id
    return traces


@pytest.fixture(scope="module")
def traces():
    return recorded()


@pytest.fixture(scope="module")
def base(tmp_path_factory):
    return make_root(tmp_path_factory.mktemp("traces"), "a")


@pytest.fixture
def root(tmp_path, base, traces):
    copy = tmp_path / "root"
    shutil.copytree(base, copy)
    write(copy, traces)
    return copy


def write(root, traces: dict[str, dict]) -> None:
    folder = root / TRACES
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    for trace_id, trace in traces.items():
        (folder / f"{trace_id}.json").write_text(json.dumps(trace, ensure_ascii=False), encoding="utf-8")


def test_recordings_are_published_unchanged_and_listed_in_the_manifest(root, traces):
    files = export(root)
    for trace_id, trace in traces.items():
        assert doc(files, f"traces/{trace_id}.json") == trace
    entries = doc(files, "manifest.json")["traces"]
    assert [(e["trace_id"], e["path"]) for e in entries] == [(t, f"traces/{t}.json") for t in sorted(traces)]
    assert {e["behavior"] for e in entries} == {"parallel", "clarify_resume", "retry", "gave_up"}


def test_without_recordings_the_manifest_lists_none(base):
    assert doc(export(base), "manifest.json")["traces"] == []


def test_every_required_behavior_needs_a_recording(root, traces):
    write(root, {k: v for k, v in traces.items() if k != "retry"})
    with pytest.raises(SourceError, match="no recording shows retry"):
        export(root)


def test_a_recording_must_show_the_behavior_it_is_filed_under(root, traces):
    changed = json.loads(json.dumps(traces))
    changed["parallel"]["recording"]["behavior"] = "retry"
    write(root, changed)
    with pytest.raises(SourceError, match="parallel.json: does not show retry"):
        export(root)


def test_contradictory_times_fail_the_export(root, traces):
    changed = json.loads(json.dumps(traces))
    event = changed["retry"]["events"][0]
    event["end_ms"] = event["start_ms"] - 1
    write(root, changed)
    with pytest.raises(SourceError, match="retry.json: event 0 ends before it starts"):
        export(root)


def test_unknown_event_types_fail_the_export(root, traces):
    changed = json.loads(json.dumps(traces))
    changed["retry"]["events"][0]["type"] = "invented"
    write(root, changed)
    with pytest.raises(SourceError, match="retry.json: does not match Trace"):
        export(root)


def test_tool_results_must_say_they_are_demo_data(root, traces):
    changed = json.loads(json.dumps(traces))
    attempt = next(e for e in changed["parallel"]["events"] if e["type"] == "tool_attempt")
    attempt["data"]["result"] = "台積電 股價：600 元"
    write(root, changed)
    with pytest.raises(SourceError, match=f"event {attempt['seq']} returns data not labeled as demo data"):
        export(root)


def test_a_question_from_a_data_set_fails_and_names_only_the_trace(root, traces):
    prompt = (root / "datasets" / "train.jsonl").read_text(encoding="utf-8").splitlines()[0]
    text = json.loads(prompt)["prompt"]
    changed = json.loads(json.dumps(traces))
    changed["gave-up"]["recording"]["questions"] = [text]
    write(root, changed)
    with pytest.raises(SourceError, match="gave-up.json: a question matches a data set prompt") as error:
        export(root)
    assert text not in str(error.value)

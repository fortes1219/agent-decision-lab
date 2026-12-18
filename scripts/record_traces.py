"""Record the agent runs shown on the dashboard, with decisions from the fine-tuned model.

Run from the repository root: uv run --no-sync python -m scripts.record_traces

Reads configs/traces.yaml. Starts one llama-server on the CPU at below-normal priority (as
src/infer_llama.py does), and lowers this process's priority too. For each segment it tries the
candidate questions in order, answering the agent's questions with the listed supplements, until a
run shows the segment's behavior. Events come from the running agent and are written unchanged.

Files are written to results/agent-traces/<trace_id>.json only when every segment was recorded.
If a segment cannot be recorded, nothing is written, and the script says which segment and how many
questions it tried. Before starting, it checks that no question, alone or with its supplements,
matches a training or validation prompt, and prints only the number of matches. The test splits are
read only by the dashboard export, which runs the same check against every split.
"""

import json
import os
from pathlib import Path

import yaml
from langgraph.checkpoint.memory import InMemorySaver
from pydantic import BaseModel, ConfigDict, Field

from src.agent.deciders import LlamaDecider
from src.agent.graph import build_graph, send
from src.agent.recording import BEHAVIORS, Behavior, problems, texts_of
from src.agent.tools import FakeTools, TransientToolError
from src.agent.trace import Recorder
from src.dashboard.sources import git_head
from src.infer_llama import llama_server, server_version, sha256_file
from src.split import HASHED_SPLITS, SPLIT_FILES, read_split

CONFIG = Path("configs/traces.yaml")
OUT = Path("results/agent-traces")
ERRORS = {"TransientToolError": TransientToolError}


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Candidate(Strict):
    question: str
    supplements: list[str]


class Segment(Strict):
    trace_id: str
    title: str
    behavior: Behavior
    tool_delays_s: dict[str, float]
    tool_errors: dict[str, list[str]]
    candidates: list[Candidate] = Field(min_length=1)


class TracesConfig(Strict):
    model: Path
    threads: int
    retry_interval_s: float
    segments: list[Segment]


def dataset_matches(config: TracesConfig) -> int:
    splits = [split for split in SPLIT_FILES if split not in HASHED_SPLITS]
    prompts = {record.prompt.strip() for split in splits for record in read_split(split)}
    texts = [text for segment in config.segments for c in segment.candidates for text in texts_of(c.question, c.supplements)]
    return sum(text.strip() in prompts for text in texts)


def attempt(segment: Segment, candidate: Candidate, decider, retry_interval: float) -> Recorder:
    """One conversation: the question, then supplements while the agent keeps asking."""
    trace = Recorder()
    errors = {tool: [ERRORS[name]() for name in names] for tool, names in segment.tool_errors.items()}
    tools = FakeTools(errors, segment.tool_delays_s)
    graph = build_graph(decider, tools, InMemorySaver(), retry_interval=retry_interval, trace=trace)
    answer = send(graph, segment.trace_id, candidate.question)
    supplements = iter(candidate.supplements)
    while answer.waiting and (supplement := next(supplements, None)) is not None:
        answer = send(graph, segment.trace_id, supplement)
    return trace


def record(segment: Segment, decider, config: TracesConfig, env: dict) -> dict | None:
    for tried, candidate in enumerate(segment.candidates, start=1):
        trace = attempt(segment, candidate, decider, config.retry_interval_s)
        shown = BEHAVIORS[segment.behavior](trace.events) and not problems(trace.events)
        print(f"{segment.trace_id}: question {tried} {'shows' if shown else 'does not show'} {segment.behavior}")
        if shown:
            recording = {
                "trace_id": segment.trace_id,
                "title": segment.title,
                "behavior": segment.behavior,
                **env,
                "tool_errors": segment.tool_errors,
                "tool_delays_s": segment.tool_delays_s,
                "questions_tried": tried,
                "questions": [c.question for c in segment.candidates[:tried]],
                "supplements": candidate.supplements,
            }
            return {"recording": recording, "events": [event.model_dump(mode="json") for event in trace.events]}
    return None


def main() -> None:
    config = TracesConfig.model_validate(yaml.safe_load(CONFIG.read_text(encoding="utf-8")))
    matches = dataset_matches(config)
    print(f"questions matching a training or validation prompt: {matches}")
    if matches:
        raise SystemExit("rewrite the matching questions in configs/traces.yaml")
    if os.name == "nt":
        # psutil comes with the train extra, not the base install; only recording needs it.
        import psutil

        psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    env = {
        "commit": git_head(Path("."))[0],
        "model": config.model.name,
        "model_sha256": sha256_file(config.model),
        "backend": server_version(),
        "threads": config.threads,
    }
    with llama_server(config.model, config.threads) as server:
        decider = LlamaDecider(server)
        traces = {segment.trace_id: record(segment, decider, config, env) for segment in config.segments}
    missing = [trace_id for trace_id, trace in traces.items() if trace is None]
    if missing:
        raise SystemExit(f"not recorded: {', '.join(missing)}; nothing written")
    OUT.mkdir(parents=True, exist_ok=True)
    for trace_id, trace in traces.items():
        text = json.dumps(trace, ensure_ascii=False, indent=2) + "\n"
        (OUT / f"{trace_id}.json").write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {len(traces)} traces to {OUT}")


if __name__ == "__main__":
    main()

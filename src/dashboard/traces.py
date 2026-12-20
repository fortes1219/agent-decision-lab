"""The recorded agent runs: read from results/agent-traces/, checked, and published unchanged.

A recording is rejected when its events contradict themselves or the agent's limits, when it does
not show the behavior it is filed under, when a tool result is not labeled as demo data, or when one
of its questions matches a data set prompt. Once any recording exists, every required behavior must
have one. With no recordings at all, the page shows the runs as not recorded.
"""

from pathlib import Path

from src.agent.recording import BEHAVIORS, problems, texts_of
from src.agent.tools import FAKE
from src.dashboard import contract as K
from src.dashboard.sources import Reader, SourceError
from src.split import SPLIT_FILES

TRACES = Path("results/agent-traces")
REQUIRED = ("parallel", "clarify_resume", "retry", "gave_up")
DATA_TOOLS = ("market_data", "retrieve")


def unlabeled_results(trace: K.Trace) -> list[int]:
    """Successful tool results that do not say they are demo data."""
    return [
        event.seq
        for event in trace.events
        if event.type == "tool_attempt" and event.node in DATA_TOOLS and event.data.get("ok")
        and FAKE not in str(event.data.get("result", ""))
    ]


def check(path: Path, trace: K.Trace) -> list[str]:
    behavior = trace.recording.behavior
    found = [f"{path.as_posix()}: {problem}" for problem in problems(trace.events)]
    if path.stem != trace.recording.trace_id:
        found.append(f"{path.as_posix()}: trace_id {trace.recording.trace_id!r} differs from the file name")
    if not BEHAVIORS[behavior](trace.events):
        found.append(f"{path.as_posix()}: does not show {behavior}")
    found += [f"{path.as_posix()}: event {seq} returns data not labeled as demo data" for seq in unlabeled_results(trace)]
    return found


def in_datasets(reader: Reader, traces: dict[str, K.Trace]) -> list[str]:
    """Trace ids whose questions, alone or with supplements, match a data set prompt. Only ids are
    reported, never the matching text."""
    prompts = {record.prompt.strip() for split in SPLIT_FILES for record in reader.split(split)}
    return [
        trace_id
        for trace_id, trace in traces.items()
        if any(
            text.strip() in prompts
            for question in trace.recording.questions
            for text in texts_of(question, trace.recording.supplements)
        )
    ]


def trace_documents(reader: Reader) -> tuple[dict[str, K.Trace], list[K.TraceEntry]]:
    """Output files under traces/, and the manifest entries that list them."""
    paths = sorted((reader.root / TRACES).glob("*.json"))
    traces = {path.stem: reader.model(TRACES / path.name, K.Trace, reader.json(TRACES / path.name)) for path in paths}
    if not traces:
        return {}, []
    found = [problem for trace_id, trace in traces.items() for problem in check(TRACES / f"{trace_id}.json", trace)]
    shown = {trace.recording.behavior for trace in traces.values()}
    found += [f"{TRACES.as_posix()}: no recording shows {behavior}" for behavior in REQUIRED if behavior not in shown]
    found += [f"{TRACES.as_posix()}/{trace_id}.json: a question matches a data set prompt" for trace_id in in_datasets(reader, traces)]
    if found:
        raise SourceError("\n".join(found))
    files = {f"traces/{trace_id}.json": trace for trace_id, trace in traces.items()}
    entries = [
        K.TraceEntry(trace_id=trace_id, title=trace.recording.title, behavior=trace.recording.behavior, path=name)
        for name, (trace_id, trace) in zip(files, traces.items())
    ]
    return files, entries

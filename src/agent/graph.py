"""The agent's state machine.

decide validates the decider's output as a Decision and sends each runnable tool call to its node in
parallel. Tool nodes retry transient errors; once retries run out, their error handler records the
failure and the turn goes on. clarify pauses the run with interrupt() until the user answers, then
decides again; calls already run this turn are skipped. respond writes the reply and the history.
A recorder, if given, gets an event for each of these steps; it never changes what a node returns.
"""

from dataclasses import dataclass, field

from langgraph.errors import GraphInterrupt, NodeError
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, RetryPolicy, Send, interrupt
from pydantic import ValidationError

from src.agent.deciders import Decider
from src.agent.state import AgentState, call_key, new_turn, with_supplement
from src.agent.tools import OUT_OF_SCOPE_REPLY, FakeTools, TransientToolError, describe
from src.agent.trace import NoRecorder, Recorder
from src.schemas import Decision

MAX_CLARIFY_ROUNDS = 2
MAX_ATTEMPTS = 3

MISSING_LABELS = {"company": "公司", "time_range": "期間", "metric": "指標"}

OUTCOME_NOTES = {
    "answered": [],
    "invalid_output": ["無法理解這個問題，請換個說法再問一次。"],
    "gave_up": [f"已經反問 {MAX_CLARIFY_ROUNDS} 次，資訊仍然不足，這一輪先結束。"],
}


def missing_of(calls: list[dict]) -> list[str]:
    return list(dict.fromkeys(item for call in calls if call["action"] == "clarify" for item in call["missing"]))


def result_texts(state: AgentState) -> list[str]:
    return [result["text"] for result in state["results"] or []]


def finish(payload: dict, ok: bool, text: str) -> Command:
    """Records one tool call's result and moves on to what decide chose for this turn."""
    call = payload["call"]
    return Command(
        update={"results": [{"call": call, "ok": ok, "text": text}], "done": [call_key(call)]},
        goto=payload["then"],
    )


def build_graph(
    decider: Decider, tools: FakeTools, checkpointer=None, retry_interval: float = 0.5, trace: Recorder | None = None
):
    trace = trace or NoRecorder()

    def decide(state: AgentState) -> Command:
        done = set(state["done"] or [])
        with trace.span("decision", "decide", question=state["question"]) as event:
            raw = decider(state["question"])
            event["raw_output"] = raw
            try:
                decision = Decision.model_validate_json(raw)
            except ValidationError:
                event["valid"] = False
                return Command(update={"outcome": "invalid_output"}, goto="respond")
            calls = [call.model_dump() for call in decision.tool_calls]
            runnable = [call for call in calls if call["action"] != "clarify" and call_key(call) not in done]
            then = "clarify" if missing_of(calls) else "respond"
            event |= {"valid": True, "calls": calls, "dispatch": [call["action"] for call in runnable], "then": then}
        for call in calls:
            if call_key(call) in done:
                trace.point("skip", "decide", branch=call_key(call), call=call, reason="already_run_this_turn")
        sends = [Send(call["action"], {"call": call, "then": then}) for call in runnable]
        return Command(update={"calls": calls}, goto=sends or then)

    def clarify(state: AgentState) -> Command:
        if state["rounds"] >= MAX_CLARIFY_ROUNDS:
            trace.point("node", "clarify", rounds=state["rounds"], limit=MAX_CLARIFY_ROUNDS, goto="respond")
            return Command(update={"outcome": "gave_up"}, goto="respond")
        missing = missing_of(state["calls"])
        ask = "請補充" + "、".join(MISSING_LABELS[item] for item in missing) + "。"
        request = {"question": "\n".join([*result_texts(state), ask]), "missing": missing}
        try:
            answer = interrupt(request)
        except GraphInterrupt:
            trace.point("pause", "clarify", round=state["rounds"] + 1, done=state["done"] or [], **request)
            raise
        question = with_supplement(state["question"], answer)
        trace.point(
            "resume", "clarify", round=state["rounds"] + 1, answer=answer, done=state["done"] or [],
            question_before=state["question"], question_after=question,
        )
        return Command(update={"question": question, "rounds": state["rounds"] + 1}, goto="decide")

    def respond(state: AgentState) -> dict:
        reply = "\n".join([*result_texts(state), *OUTCOME_NOTES[state["outcome"]]])
        results = [{"call": result["call"], "ok": result["ok"]} for result in state["results"] or []]
        trace.point("end", "respond", outcome=state["outcome"], rounds=state["rounds"], results=results, reply=reply)
        return {"reply": reply, "history": [{"question": state["question"], "reply": reply}]}

    def tool_failed(payload: dict, error: NodeError) -> Command:
        name = type(error.error).__name__
        call = payload["call"]
        trace.point("node", call["action"], branch=call_key(call), error=name, handled="failure_recorded")
        return finish(payload, ok=False, text=f"{describe(call)}：查詢失敗（{name}）")

    def market_data(payload: dict) -> Command:
        call = payload["call"]
        with trace.attempt("market_data", call_key(call), call=call) as event:
            text = tools.market_data(call["company"], call["field"])
            event["result"] = text
        return finish(payload, ok=True, text=text)

    def retrieve(payload: dict) -> Command:
        call = payload["call"]
        with trace.attempt("retrieve", call_key(call), call=call) as event:
            text = tools.retrieve(call["doc_type"], call["company"])
            event["result"] = text
        return finish(payload, ok=True, text=text)

    def out_of_scope(payload: dict) -> Command:
        call = payload["call"]
        with trace.attempt("out_of_scope", call_key(call), call=call) as event:
            event["result"] = OUT_OF_SCOPE_REPLY
        return finish(payload, ok=True, text=OUT_OF_SCOPE_REPLY)

    retry = RetryPolicy(
        initial_interval=retry_interval, max_attempts=MAX_ATTEMPTS, jitter=False, retry_on=TransientToolError
    )
    after_tool = ("clarify", "respond")
    builder = StateGraph(AgentState)
    builder.add_node("decide", decide, destinations=("market_data", "retrieve", "out_of_scope", *after_tool))
    builder.add_node("market_data", market_data, retry_policy=retry, error_handler=tool_failed, destinations=after_tool)
    builder.add_node("retrieve", retrieve, retry_policy=retry, error_handler=tool_failed, destinations=after_tool)
    builder.add_node("out_of_scope", out_of_scope, destinations=after_tool)
    builder.add_node("clarify", clarify, destinations=("decide", "respond"))
    builder.add_node("respond", respond)
    builder.add_edge(START, "decide")
    builder.add_edge("respond", END)
    return builder.compile(checkpointer=checkpointer)


@dataclass
class Answer:
    text: str
    waiting: bool
    steps: list[str] = field(default_factory=list)


def send(graph, thread_id: str, text: str) -> Answer:
    """One user message: the answer to a pending question back, or else a new question."""
    config = {"configurable": {"thread_id": thread_id}}
    pending = graph.get_state(config).interrupts
    payload = Command(resume=text) if pending else new_turn(text)
    steps = [node for chunk in graph.stream(payload, config, stream_mode="updates") for node in chunk]
    snapshot = graph.get_state(config)
    if snapshot.interrupts:
        return Answer(snapshot.interrupts[0].value["question"], waiting=True, steps=steps)
    return Answer(snapshot.values["reply"], waiting=False, steps=steps)

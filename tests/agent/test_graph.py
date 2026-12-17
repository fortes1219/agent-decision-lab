import json
import os
import sqlite3

import pytest
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.sqlite import SqliteSaver

from src.agent.deciders import RuleDecider
from src.agent.graph import MAX_CLARIFY_ROUNDS, build_graph, send
from src.agent.tools import FAKE, OUT_OF_SCOPE_REPLY, FakeTools, TransientToolError
from src.schemas import Decision

TSMC_PRICE = {"action": "market_data", "company": "台積電", "field": "price"}
MARKET_NEWS = {"action": "retrieve", "doc_type": "news", "company": None}
ASK_COMPANY = {"action": "clarify", "missing": ["company"]}
OUT = {"action": "out_of_scope"}


def decision(*calls):
    return json.dumps({"tool_calls": list(calls)}, ensure_ascii=False)


class Scripted:
    """Answers with the output of the first rule whose text occurs in the question; keeps every question."""

    def __init__(self, *rules):
        self.rules = rules
        self.questions = []

    def __call__(self, question):
        self.questions.append(question)
        return next(output for text, output in self.rules if text in question)


def agent(decider, tools=None, checkpointer=None):
    tools = tools or FakeTools()
    return build_graph(decider, tools, checkpointer or InMemorySaver(), retry_interval=0), tools


def test_market_data_calls_the_tool_once_and_labels_fake_data():
    graph, tools = agent(Scripted(("", decision(TSMC_PRICE))))
    answer = send(graph, "t", "台積電股價")
    assert not answer.waiting
    assert tools.calls == {"market_data": 1}
    assert "台積電 股價：" in answer.text and FAKE in answer.text
    assert answer.steps == ["decide", "market_data", "respond"]


def test_retrieve_without_company_searches_the_whole_market():
    graph, tools = agent(Scripted(("", decision(MARKET_NEWS))))
    answer = send(graph, "t", "最近有什麼新聞")
    assert tools.calls == {"retrieve": 1}
    assert "整體市場 新聞" in answer.text and FAKE in answer.text


def test_out_of_scope_calls_no_tool():
    graph, tools = agent(Scripted(("", decision(OUT))))
    answer = send(graph, "t", "講個笑話")
    assert sum(tools.calls.values()) == 0
    assert answer.text == OUT_OF_SCOPE_REPLY


def test_compound_intent_runs_every_call():
    graph, tools = agent(Scripted(("", decision(TSMC_PRICE, MARKET_NEWS))))
    answer = send(graph, "t", "台積電股價和大盤新聞")
    assert tools.calls == {"market_data": 1, "retrieve": 1}
    assert "台積電 股價：" in answer.text and "整體市場 新聞" in answer.text
    assert set(answer.steps) == {"decide", "market_data", "retrieve", "respond"}


def test_clarify_pauses_then_resumes_with_the_answer():
    decider = Scripted(("補充：台積電", decision(TSMC_PRICE)), ("", decision(ASK_COMPANY)))
    graph, tools = agent(decider)

    asked = send(graph, "t", "它股價多少")
    assert asked.waiting and "請補充公司" in asked.text
    assert sum(tools.calls.values()) == 0

    answered = send(graph, "t", "台積電")
    assert not answered.waiting
    assert "台積電 股價：" in answered.text
    assert decider.questions == ["它股價多少", "它股價多少\n補充：台積電"]


def test_calls_run_before_clarify_are_not_run_again():
    decider = Scripted(
        ("補充：台積電", decision(MARKET_NEWS, TSMC_PRICE)),
        ("", decision(MARKET_NEWS, ASK_COMPANY)),
    )
    graph, tools = agent(decider)

    asked = send(graph, "t", "大盤新聞，還有它的股價")
    assert asked.waiting
    assert "整體市場 新聞" in asked.text, "partial results come with the question"
    assert tools.calls == {"retrieve": 1}

    answered = send(graph, "t", "台積電")
    assert tools.calls == {"retrieve": 1, "market_data": 1}
    assert "整體市場 新聞" in answered.text and "台積電 股價：" in answered.text


def test_clarify_stops_after_the_round_limit():
    decider = Scripted(("", decision(ASK_COMPANY)))
    graph, _ = agent(decider)
    replies = [send(graph, "t", text) for text in ("它呢", "不知道", "還是不知道")]
    assert [r.waiting for r in replies] == [True, True, False]
    assert f"已經反問 {MAX_CLARIFY_ROUNDS} 次" in replies[-1].text
    assert len(decider.questions) == MAX_CLARIFY_ROUNDS + 1


def test_empty_answer_still_counts_as_a_round():
    decider = Scripted(("", decision(ASK_COMPANY)))
    graph, _ = agent(decider)
    replies = [send(graph, "t", text) for text in ("它呢", "", "")]
    assert [r.waiting for r in replies] == [True, True, False]


def test_resumes_after_the_process_restarts(tmp_path):
    db = tmp_path / "agent.sqlite"
    decider = Scripted(("補充：台積電", decision(TSMC_PRICE)), ("", decision(ASK_COMPANY)))

    first = sqlite3.connect(db, check_same_thread=False)
    graph, _ = agent(decider, checkpointer=SqliteSaver(first))
    assert send(graph, "t", "它股價多少").waiting
    first.close()

    second = sqlite3.connect(db, check_same_thread=False)
    graph, _ = agent(decider, checkpointer=SqliteSaver(second))
    answered = send(graph, "t", "台積電")
    second.close()
    assert not answered.waiting and "台積電 股價：" in answered.text


def test_threads_do_not_share_state():
    decider = Scripted(
        ("補充：台積電", decision(TSMC_PRICE)),
        ("新聞", decision(MARKET_NEWS)),
        ("", decision(ASK_COMPANY)),
    )
    graph, _ = agent(decider)
    assert send(graph, "a", "它股價多少").waiting
    news = send(graph, "b", "大盤新聞")
    assert not news.waiting and "整體市場 新聞" in news.text
    resumed = send(graph, "a", "台積電")
    assert "台積電 股價：" in resumed.text and "新聞" not in resumed.text


def test_next_turn_starts_clean_and_history_grows():
    decider = Scripted(("新聞", decision(MARKET_NEWS)), ("", decision(TSMC_PRICE)))
    graph, _ = agent(decider)
    send(graph, "t", "台積電股價")
    second = send(graph, "t", "大盤新聞")
    assert "台積電" not in second.text
    history = graph.get_state({"configurable": {"thread_id": "t"}}).values["history"]
    assert [h["question"] for h in history] == ["台積電股價", "大盤新聞"]


def test_transient_failure_is_retried_until_it_succeeds():
    tools = FakeTools({"market_data": [TransientToolError(), TransientToolError()]})
    graph, _ = agent(Scripted(("", decision(TSMC_PRICE))), tools)
    answer = send(graph, "t", "台積電股價")
    assert tools.calls == {"market_data": 3}
    assert "台積電 股價：" in answer.text and "失敗" not in answer.text


def test_exhausted_retries_report_the_failure_and_keep_other_results():
    tools = FakeTools({"market_data": [TransientToolError()] * 3})
    graph, _ = agent(Scripted(("", decision(TSMC_PRICE, MARKET_NEWS))), tools)
    answer = send(graph, "t", "台積電股價和大盤新聞")
    assert tools.calls == {"market_data": 3, "retrieve": 1}
    assert "台積電 股價：查詢失敗（TransientToolError）" in answer.text
    assert "整體市場 新聞" in answer.text


def test_other_errors_are_not_retried():
    tools = FakeTools({"retrieve": [ValueError("bad")]})
    graph, _ = agent(Scripted(("", decision(MARKET_NEWS))), tools)
    answer = send(graph, "t", "大盤新聞")
    assert tools.calls == {"retrieve": 1}
    assert "整體市場 新聞：查詢失敗（ValueError）" in answer.text


@pytest.mark.parametrize("output", ["not json", '{"tool_calls": []}', '{"tool_calls": [{"action": "buy"}]}'])
def test_invalid_decider_output_runs_no_tool(output):
    graph, tools = agent(Scripted(("", output)))
    answer = send(graph, "t", "台積電股價")
    assert sum(tools.calls.values()) == 0
    assert "無法理解" in answer.text
    assert answer.steps == ["decide", "respond"]


@pytest.mark.parametrize(
    ("question", "actions"),
    [
        ("台積電股價", ["market_data"]),
        ("股價多少", ["clarify"]),
        ("最近的財報", ["retrieve"]),
        ("鴻海的新聞和成交量", ["retrieve", "market_data"]),
        ("講個笑話", ["out_of_scope"]),
    ],
)
def test_rule_decider_outputs_a_valid_decision(question, actions):
    decided = Decision.model_validate_json(RuleDecider()(question))
    assert [call.action for call in decided.tool_calls] == actions


def test_tracing_is_off_after_import():
    assert os.environ["LANGSMITH_TRACING_V2"] == "false"
    assert os.environ["LANGSMITH_TRACING"] == "false"

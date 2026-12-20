"""Deciders: functions from a question to the raw decision text, which the graph then validates.

RuleDecider is a keyword demo that runs without a GPU; it is not the model. ModelDecider runs the
fine-tuned model through src.infer, with constrained decoding on by default. LlamaDecider asks a
running llama-server, with the inference settings and schema of src.infer_llama.
"""

import json
from collections.abc import Callable
from pathlib import Path

Decider = Callable[[str], str]

DEMO_COMPANIES = ("台積電", "鴻海", "聯發科", "台達電", "中華電")

FIELD_WORDS = {"股價": "price", "價格": "price", "成交量": "volume", "漲跌": "change", "漲幅": "change"}
DOC_WORDS = {"財報": "financial_report", "新聞": "news", "研究報告": "research", "研報": "research"}


def found(words: dict[str, str], text: str) -> list[str]:
    """Values of the words that occur in text, without repeats, in table order."""
    return list(dict.fromkeys(value for word, value in words.items() if word in text))


class RuleDecider:
    """Keyword rules: a field word asks for market data, a document word asks for documents.

    A field word without a known company asks back for the company; no keyword at all is out of
    scope.
    """

    def __call__(self, question: str) -> str:
        company = next((name for name in DEMO_COMPANIES if name in question), None)
        fields = found(FIELD_WORDS, question)
        docs = found(DOC_WORDS, question)
        calls = [{"action": "retrieve", "doc_type": doc, "company": company} for doc in docs]
        calls += [{"action": "market_data", "company": company, "field": field} for field in fields if company]
        calls += [{"action": "clarify", "missing": ["company"]}] if fields and not company else []
        return json.dumps({"tool_calls": calls or [{"action": "out_of_scope"}]}, ensure_ascii=False)


class ModelDecider:
    """The base model with an optional LoRA adapter, decoding greedily. Needs the train extra and a GPU."""

    def __init__(self, config_path: Path, adapter: Path | None, constrained: bool = True):
        from src.config import load_train_config
        from src.infer import generator, greedy_model

        model, tokenizer = greedy_model(load_train_config(config_path), adapter)
        self.run = generator(model, tokenizer, constrained)

    def __call__(self, question: str) -> str:
        from src.infer import chat

        return self.run(chat(question))


class LlamaDecider:
    """A GGUF model on llama.cpp (CPU), constrained to the Decision schema as in src.infer_llama."""

    def __init__(self, server):
        from src.infer_llama import llama_schema

        self.server = server
        self.schema = llama_schema()

    def __call__(self, question: str) -> str:
        from src.infer_llama import decide

        raw, _, _ = decide(self.server, question, self.schema)
        return raw

"""Tools that return made-up data. Every item they return is labeled as demo data."""

import threading
import time
import zlib
from collections import Counter

FAKE = "示範用假資料"
MARKET = "整體市場"

FIELD_LABELS = {"price": "股價", "volume": "成交量", "change": "漲跌幅"}
DOC_LABELS = {"financial_report": "財報", "news": "新聞", "research": "研究報告"}

# Each field maps a stable hash of (company, field) to a plausible-looking value.
FIELD_VALUES = {
    "price": lambda h: f"{10 + h % 99000 / 100:.2f} 元",
    "volume": lambda h: f"{1000 + h % 90000:,} 張",
    "change": lambda h: f"{(h % 1001 - 500) / 100:+.2f}%",
}

OUT_OF_SCOPE_REPLY = "這個問題不在服務範圍；這裡只查個股行情與財報、新聞、研究報告。"


class TransientToolError(Exception):
    """A failure worth retrying, such as a timeout."""


DESCRIPTIONS = {
    "market_data": lambda call: f"{call['company']} {FIELD_LABELS[call['field']]}",
    "retrieve": lambda call: f"{call['company'] or MARKET} {DOC_LABELS[call['doc_type']]}",
    "out_of_scope": lambda call: "範圍判斷",
}


def describe(call: dict) -> str:
    """Short label of what a tool call asks for, used in failure messages."""
    return DESCRIPTIONS[call["action"]](call)


def stable_hash(*parts: str) -> int:
    return zlib.crc32("\x1f".join(parts).encode("utf-8"))


class FakeTools:
    """Fake market data and document search.

    failures maps a tool name to the exceptions its next calls raise, one per call, in order;
    once the list is used up the tool succeeds. delays maps a tool name to seconds every call of it
    waits first: a simulated latency that makes parallel calls visible, not a measured one. calls
    counts every call, failed ones included.
    """

    def __init__(self, failures: dict[str, list[Exception]] | None = None, delays: dict[str, float] | None = None):
        self.failures = {name: list(errors) for name, errors in (failures or {}).items()}
        self.delays = dict(delays or {})
        self.calls: Counter[str] = Counter()
        self.lock = threading.Lock()

    def check(self, name: str) -> None:
        with self.lock:
            self.calls[name] += 1
            pending = self.failures.get(name, [])
            error = pending.pop(0) if pending else None
        time.sleep(self.delays.get(name, 0))
        if error is not None:
            raise error

    def market_data(self, company: str, field: str) -> str:
        self.check("market_data")
        value = FIELD_VALUES[field](stable_hash(company, field))
        return f"{company} {FIELD_LABELS[field]}：{value}（{FAKE}）"

    def retrieve(self, doc_type: str, company: str | None) -> str:
        self.check("retrieve")
        subject = company or MARKET
        label = DOC_LABELS[doc_type]
        titles = [f"- {subject} {label} 第 {n} 篇（{FAKE}）" for n in (1, 2)]
        return "\n".join([f"{subject} {label}：", *titles])

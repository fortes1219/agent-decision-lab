"""Build datasets/test.jsonl from samples.txt and companies.tsv.

Run from the repository root: uv run python datasets/generation/test/build.py
Refuses to write once the test split is frozen (datasets/test.sha256 exists).
"""

import json
import sys
from collections import Counter
from itertools import combinations
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT))

from src.schemas import Decision, Record  # noqa: E402

OUTPUT = ROOT / "datasets" / "test.jsonl"
FREEZE_MARK = ROOT / "datasets" / "test.sha256"

FIELDS = {"P": "price", "V": "volume", "C": "change"}
DOC_TYPES = {"F": "financial_report", "N": "news", "R": "research"}
MISSING = {"c": "company", "t": "time_range", "m": "metric"}
NEAR_DUP = 0.6


def tool_call(code: str) -> dict:
    kind, _, value = code.strip().partition(":")
    builders = {
        **{key: lambda field=field: {"action": "market_data", "company": value, "field": field}
           for key, field in FIELDS.items()},
        **{key: lambda doc=doc: {"action": "retrieve", "doc_type": doc, "company": None if value == "-" else value}
           for key, doc in DOC_TYPES.items()},
        "Q": lambda: {"action": "clarify", "missing": [MISSING[letter] for letter in value]},
        "X": lambda: {"action": "out_of_scope"},
    }
    return builders[kind]()


def read_companies() -> dict[str, tuple[str, str]]:
    rows = (HERE / "companies.tsv").read_text(encoding="utf-8").splitlines()[1:]
    return {name: (ticker, kind) for name, ticker, kind in (row.split("\t") for row in rows if row)}


def read_samples() -> list[tuple[str, tuple[str, ...], str, list[dict]]]:
    samples = []
    group, tags = "", ()
    for line in (HERE / "samples.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            group, _, rest = line[3:].partition("|")
            group, tags = group.strip(), tuple(tag.strip() for tag in rest.split(",") if tag.strip())
            continue
        if not line.strip() or line.startswith("#"):
            continue
        prompt, _, codes = line.partition(" => ")
        samples.append((group, tags, prompt, [tool_call(code) for code in codes.split(" ; ")]))
    return samples


def grams(text: str) -> set[str]:
    return {text[start : start + 5] for start in range(len(text) - 4)} or {text}


def problems(samples, companies) -> list[str]:
    found = []
    for _, _, prompt, calls in samples:
        for name in {call["company"] for call in calls if call.get("company")}:
            if name not in prompt:
                found.append(f"company not in prompt: {name} / {prompt}")
            if name not in companies:
                found.append(f"company not in companies.tsv: {name}")
    for (_, _, left, _), (_, _, right, _) in combinations(samples, 2):
        a, b = grams(left), grams(right)
        if len(a & b) / len(a | b) >= NEAR_DUP:
            found.append(f"near duplicate inside test: {left} / {right}")
    return found


def stats(samples, companies) -> list[str]:
    actions, single, tags_count, kinds = Counter(), Counter(), Counter(), Counter()
    with_company = 0
    for _, tags, _, calls in samples:
        names = {call["action"] for call in calls}
        actions.update(names)
        single.update(names if len(calls) == 1 else ())
        tags_count.update(tags)
        sample_kinds = {companies[call["company"]][1] for call in calls if call.get("company")}
        with_company += bool(sample_kinds)
        kinds.update(sample_kinds)
    return [
        f"samples {len(samples)}, groups {len({group for group, *_ in samples})}",
        f"samples per action {dict(actions)}",
        f"single-intent samples per action {dict(single)}",
        f"hard cases {dict(tags_count)}",
        f"samples with a company {with_company}; by company kind {dict(kinds)}",
    ]


def main() -> int:
    samples, companies = read_samples(), read_companies()
    found = problems(samples, companies)
    print("\n".join([*found, *stats(samples, companies)]))
    if found:
        return 1
    if FREEZE_MARK.exists():
        print("test is frozen; nothing written")
        return 1
    lines = []
    for number, (group, _, prompt, calls) in enumerate(samples, 1):
        Decision.model_validate({"tool_calls": calls})
        completion = json.dumps({"tool_calls": calls}, ensure_ascii=False, separators=(",", ":"))
        record = Record(id=f"te-{number:04d}", group_id=group, source="fable-5.2", prompt=prompt, completion=completion)
        lines.append(json.dumps(record.model_dump(), ensure_ascii=False))
    OUTPUT.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"wrote {len(lines)} records")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())

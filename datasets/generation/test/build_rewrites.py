"""Build datasets/test_rewrites.jsonl from rewrites.txt, and freeze its SHA-256.

Run from the repository root: uv run python datasets/generation/test/build_rewrites.py
Each record is one question from test.jsonl with three rewrites of it: vague, partial and clear.
Pass --check to print the problems without writing. Refuses to write once
datasets/test_rewrites.sha256 exists.
"""

import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from build import ROOT, tool_call  # noqa: E402

from src.schemas import Decision  # noqa: E402

OUTPUT = ROOT / "datasets" / "test_rewrites.jsonl"
FREEZE_MARK = ROOT / "datasets" / "test_rewrites.sha256"
LEVELS = ("vague", "partial", "clear")
TAGS = {"action", "clarify_timing", "company", "extra", "format", "missed", "other_params"}


def completion(calls: list[dict]) -> str:
    Decision.model_validate({"tool_calls": calls})
    return json.dumps({"tool_calls": calls}, ensure_ascii=False, separators=(",", ":"))


def read_rewrites() -> list[dict]:
    records = []
    for line in (HERE / "rewrites.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            origin, tag, key = (part.strip() for part in line[3:].split("|"))
            records.append({"id": origin, "source": "fable-5.2", "tag": tag, "key": key, "rewrites": []})
            continue
        if not line.strip() or line.startswith("#"):
            continue
        head, _, codes = line.partition(" => ")
        level, _, prompt = (part.strip() for part in head.partition("|"))
        calls = [tool_call(code) for code in codes.split(" ; ")]
        records[-1]["rewrites"].append({"level": level, "prompt": prompt, "completion": completion(calls)})
    return records


def originals() -> dict[str, dict]:
    lines = (ROOT / "datasets" / "test.jsonl").read_text(encoding="utf-8").splitlines()
    return {row["id"]: row for row in map(json.loads, lines)}


def problems(records: list[dict], test: dict[str, dict]) -> list[str]:
    found = []
    by_prompt = {row["prompt"]: row for row in test.values()}
    for record in records:
        origin = record["id"]
        if origin not in test:
            found.append(f"not a test id: {origin}")
        if record["tag"] not in TAGS:
            found.append(f"unknown tag: {origin} {record['tag']}")
        if tuple(rewrite["level"] for rewrite in record["rewrites"]) != LEVELS:
            found.append(f"levels are not vague, partial, clear: {origin}")
        for rewrite in record["rewrites"]:
            calls = json.loads(rewrite["completion"])["tool_calls"]
            for name in {call["company"] for call in calls if call.get("company")}:
                if name not in rewrite["prompt"]:
                    found.append(f"company not in prompt: {origin} {rewrite['level']}")
            same = by_prompt.get(rewrite["prompt"])
            if same is not None and (same["id"] != origin or same["completion"] != rewrite["completion"]):
                found.append(f"repeats a test question with another id or label: {origin} {rewrite['level']}")
    if len({record["id"] for record in records}) != len(records):
        found.append("a test id appears twice")
    return found


def main() -> int:
    records = read_rewrites()
    test = originals()
    found = problems(records, test)
    repeats = sum(rewrite["prompt"] == test[record["id"]]["prompt"] for record in records for rewrite in record["rewrites"])
    print("\n".join(found))
    print(f"questions {len(records)}, rewrites {sum(len(record['rewrites']) for record in records)}, same as the original {repeats}")
    if found:
        return 1
    if "--check" in sys.argv:
        return 0
    if FREEZE_MARK.exists():
        print("test_rewrites is frozen; nothing written")
        return 1
    data = "".join(json.dumps(record, ensure_ascii=False) + "\n" for record in records).encode("utf-8")
    OUTPUT.write_bytes(data)
    FREEZE_MARK.write_text(f"{hashlib.sha256(data).hexdigest()}  {OUTPUT.name}\n", encoding="utf-8", newline="\n")
    print(f"wrote and froze {len(records)} records")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())

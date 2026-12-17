"""Build datasets/test_followup.jsonl from followup.txt and companies.tsv, and freeze its SHA-256.

Run from the repository root: uv run python datasets/generation/test/build_followup.py
Each prompt is a question plus the answers to the agent's questions back, joined as in
src/agent/graph.py. Refuses to write once datasets/test_followup.sha256 exists.
"""

import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from build import ROOT, problems, read_companies, tool_call  # noqa: E402

from src.schemas import Decision, Record  # noqa: E402

OUTPUT = ROOT / "datasets" / "test_followup.jsonl"
FREEZE_MARK = ROOT / "datasets" / "test_followup.sha256"
FIRST_NUMBER = 301  # ids continue after test.jsonl


def read_followups() -> list[tuple[str, tuple[str, ...], str, list[dict]]]:
    samples, group = [], ""
    for line in (HERE / "followup.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            group = line[3:].partition("|")[0].strip()
            continue
        if not line.strip() or line.startswith("#"):
            continue
        text, _, codes = line.partition(" => ")
        prompt = "\n補充：".join(text.split(" | "))
        samples.append((group, (), prompt, [tool_call(code) for code in codes.split(" ; ")]))
    return samples


def main() -> int:
    samples = read_followups()
    found = problems(samples, read_companies())
    print("\n".join(found))
    print(f"samples {len(samples)}, per group {dict(Counter(group for group, *_ in samples))}")
    if found:
        return 1
    if FREEZE_MARK.exists():
        print("test_followup is frozen; nothing written")
        return 1
    lines = []
    for number, (group, _, prompt, calls) in enumerate(samples, FIRST_NUMBER):
        Decision.model_validate({"tool_calls": calls})
        completion = json.dumps({"tool_calls": calls}, ensure_ascii=False, separators=(",", ":"))
        record = Record(id=f"te-{number:04d}", group_id=group, source="fable-5.2", prompt=prompt, completion=completion)
        lines.append(json.dumps(record.model_dump(), ensure_ascii=False))
    data = ("\n".join(lines) + "\n").encode("utf-8")
    OUTPUT.write_bytes(data)
    FREEZE_MARK.write_text(f"{hashlib.sha256(data).hexdigest()}  {OUTPUT.name}\n", encoding="utf-8", newline="\n")
    print(f"wrote and froze {len(lines)} records")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())

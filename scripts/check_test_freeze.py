"""Check a test split against every train and validation file before freezing it.

Run from the repository root:
    uv run python -m scripts.check_test_freeze
    uv run python -m scripts.check_test_freeze --test test_followup --min-per-action 0

The references are train.jsonl, train_followup.jsonl, validation.jsonl and validation_followup.jsonl.

Output holds only test ids (or line numbers), reason codes and counts. It never
holds record text, company strings, train or validation ids, or file names.
Exit code: 0 all checks pass, 1 a check failed, 2 the files could not be read.
"""

import argparse
import json
import re
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import NamedTuple

from pydantic import ValidationError

from src.schemas import ACTION_MODELS, Decision, Record, split_of

ROOT = Path(__file__).resolve().parent.parent
NGRAM = 5
NEAR_DUP_THRESHOLD = 0.6
DEFAULT_MIN_PER_ACTION = 60
TEST_ID = re.compile(r"te-\d{4}")
ID_ERROR_LOCATIONS = {(), ("id",), ("group_id",)}


class Splits(NamedTuple):
    train: tuple[Path, ...]
    validation: tuple[Path, ...]
    test: Path


DATA = ROOT / "datasets"
TESTS = {"test": DATA / "test.jsonl", "test_followup": DATA / "test_followup.jsonl"}


def default_splits(test: str) -> Splits:
    return Splits(
        (DATA / "train.jsonl", DATA / "train_followup.jsonl"),
        (DATA / "validation.jsonl", DATA / "validation_followup.jsonl"),
        TESTS[test],
    )


@dataclass(frozen=True)
class Line:
    label: str
    record: Record | None
    codes: tuple[str, ...]


@dataclass(frozen=True)
class Report:
    problems: list[str]
    counts: dict[str, list[int]]
    company_samples: int
    unseen_samples: int
    distinct_companies: int
    distinct_unseen: int
    valid: dict[str, int]


def error_codes(error: ValidationError) -> tuple[str, ...]:
    codes = {
        "ID_FORMAT" if tuple(detail["loc"][:1]) in ID_ERROR_LOCATIONS else "SCHEMA_INVALID"
        for detail in error.errors()
    }
    return tuple(sorted(codes))


def parse(number: int, text: str, split: str) -> Line:
    try:
        row = json.loads(text)
    except json.JSONDecodeError:
        return Line(f"line:{number}", None, ("SCHEMA_INVALID",))
    if not isinstance(row, dict):
        return Line(f"line:{number}", None, ("SCHEMA_INVALID",))
    row_id = row.get("id")
    label = row_id if isinstance(row_id, str) and TEST_ID.fullmatch(row_id) else f"line:{number}"
    try:
        record = Record.model_validate(row)
    except ValidationError as error:
        return Line(label, None, error_codes(error))
    if split_of(record.id) != split:
        return Line(label, None, ("ID_FORMAT",))
    return Line(label, record, ())


def load(path: Path, split: str) -> list[Line]:
    lines = path.read_text(encoding="utf-8").split("\n")
    return [parse(number, text, split) for number, text in enumerate(lines, 1) if text.strip()]


def ngrams(text: str) -> set[str]:
    return {text[start : start + NGRAM] for start in range(len(text) - NGRAM + 1)} or {text}


def jaccard(left: set[str], right: set[str]) -> float:
    return len(left & right) / len(left | right)


def normalize_company(company: str) -> str:
    return "".join(unicodedata.normalize("NFKC", company).split())


def companies(record: Record) -> set[str]:
    calls = Decision.model_validate_json(record.completion).tool_calls
    return {normalize_company(call.company) for call in calls if getattr(call, "company", None)}


def check(splits: Splits, min_per_action: int) -> Report:
    train = [line for path in splits.train for line in load(path, "tr")]
    validation = [line for path in splits.validation for line in load(path, "va")]
    test = load(splits.test, "te")

    references = [ngrams(line.record.prompt) for line in train + validation if line.record]
    train_companies = set().union(*(companies(line.record) for line in train if line.record))
    counts = {action: [0, 0] for action in ACTION_MODELS}
    test_companies: set[str] = set()
    company_samples = unseen_samples = 0
    problems: list[str] = []

    for line in test:
        problems += [f"{line.label} {code}" for code in line.codes]
        if line.record is None:
            continue
        grams = ngrams(line.record.prompt)
        score = max((jaccard(grams, reference) for reference in references), default=0.0)
        if score >= NEAR_DUP_THRESHOLD:
            problems.append(f"{line.label} NEAR_DUP {score:.2f}")
        calls = Decision.model_validate_json(line.record.completion).tool_calls
        for action in {call.action for call in calls}:
            counts[action][int(len(calls) > 1)] += 1
        names = companies(line.record)
        test_companies |= names
        company_samples += bool(names)
        unseen_samples += bool(names - train_companies)

    for code, lines in (("TRAIN_INVALID", train), ("VALIDATION_INVALID", validation)):
        invalid = sum(1 for line in lines if line.codes)
        if invalid:
            problems.append(f"- {code} {invalid}")
    valid = {
        name: sum(1 for line in lines if line.record)
        for name, lines in (("test", test), ("train", train), ("validation", validation))
    }
    problems += [f"- EMPTY_SPLIT {name}" for name, count in valid.items() if count == 0]
    problems += [
        f"- CLASS_MIN {action} {sum(pair)}<{min_per_action}"
        for action, pair in counts.items()
        if sum(pair) < min_per_action
    ]
    return Report(
        problems,
        counts,
        company_samples,
        unseen_samples,
        len(test_companies),
        len(test_companies - train_companies),
        valid,
    )


def render(report: Report) -> list[str]:
    share = (
        f"{100 * report.unseen_samples / report.company_samples:.1f}%" if report.company_samples else "n/a"
    )
    return [
        *report.problems,
        "action single compound total",
        *(f"{action} {single} {compound} {single + compound}" for action, (single, compound) in report.counts.items()),
        f"company strings: {report.unseen_samples}/{report.company_samples} test samples have a company string "
        f"unseen in train ({share}); {report.distinct_companies} distinct company strings in test, "
        f"{report.distinct_unseen} unseen",
        f"compared: {report.valid['test']} test x {report.valid['train'] + report.valid['validation']} reference "
        f"({report.valid['train']} train + {report.valid['validation']} validation)",
        f"RESULT FAIL {len(report.problems)}" if report.problems else "RESULT PASS",
    ]


def main(argv: list[str] | None = None, splits: Splits | None = None) -> int:
    parser = argparse.ArgumentParser(description="Check a test split before freezing it.")
    parser.add_argument("--min-per-action", type=int, default=DEFAULT_MIN_PER_ACTION)
    parser.add_argument("--test", choices=TESTS, default="test")
    args = parser.parse_args(argv)
    try:
        report = check(splits or default_splits(args.test), args.min_per_action)
    except Exception as error:  # Exception text can hold file names or record text.
        print(f"ERROR {type(error).__name__}")
        return 2
    print("\n".join(render(report)))
    return 1 if report.problems else 0


if __name__ == "__main__":
    sys.exit(main())

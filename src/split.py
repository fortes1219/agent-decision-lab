"""Read dataset splits. A test split is read only after its SHA-256 matches its frozen .sha256 file."""

import hashlib
from pathlib import Path

from src.schemas import Record

DATASETS = Path(__file__).resolve().parent.parent / "datasets"
SPLIT_FILES = {
    "train": "train.jsonl",
    "validation": "validation.jsonl",
    "test": "test.jsonl",
    "train_followup": "train_followup.jsonl",
    "validation_followup": "validation_followup.jsonl",
    "test_followup": "test_followup.jsonl",
}
HASHED_SPLITS = {"test": "test.sha256", "test_followup": "test_followup.sha256"}


class HashMismatchError(Exception):
    """The split file does not match its frozen SHA-256, or the hash file is missing."""


def sha256_of(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_hash(name: str, directory: Path) -> None:
    hash_file = directory / HASHED_SPLITS[name]
    if not hash_file.exists():
        raise HashMismatchError(f"{hash_file.name} is missing")
    expected = hash_file.read_text(encoding="utf-8").split()[0]
    if sha256_of(directory / SPLIT_FILES[name]) != expected:
        raise HashMismatchError(f"{SPLIT_FILES[name]} does not match {hash_file.name}")


def read_split(name: str, directory: Path = DATASETS) -> list[Record]:
    path = directory / SPLIT_FILES[name]
    if name in HASHED_SPLITS:
        verify_hash(name, directory)
    lines = path.read_text(encoding="utf-8").split("\n")
    return [Record.model_validate_json(line) for line in lines if line.strip()]


def write_split(records: list[Record], path: Path) -> None:
    lines = [record.model_dump_json() for record in records]
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write("".join(line + "\n" for line in lines))

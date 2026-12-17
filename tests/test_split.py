import hashlib
import json

import pytest

from src.schemas import Record
from src.split import HashMismatchError, read_split, sha256_of, write_split

OUT = json.dumps({"tool_calls": [{"action": "out_of_scope"}]})


def record(id_, group_id):
    completion = json.dumps({"tool_calls": [{"action": "out_of_scope"}]})
    source = "fable-5.2" if id_.startswith("te-") else "opus-5.5"
    return json.dumps({"id": id_, "group_id": group_id, "source": source, "prompt": "講個笑話", "completion": completion})


def write(path, *lines):
    path.write_text("".join(line + "\n" for line in lines), encoding="utf-8")


def test_reads_train_records(tmp_path):
    write(tmp_path / "train.jsonl", record("tr-0001", "tr-joke"), record("tr-0002", "tr-joke"))
    assert [r.id for r in read_split("train", tmp_path)] == ["tr-0001", "tr-0002"]


def test_unicode_line_separators_stay_inside_a_record(tmp_path):
    records = [Record(id="tr-0001", group_id="tr-joke", source="opus-5.5", prompt="講\u2028個\u0085笑話", completion=OUT)]
    write_split(records, tmp_path / "train.jsonl")
    assert read_split("train", tmp_path) == records


def test_reads_test_when_hash_matches(tmp_path):
    write(tmp_path / "test.jsonl", record("te-0001", "te-joke"))
    digest = hashlib.sha256((tmp_path / "test.jsonl").read_bytes()).hexdigest()
    (tmp_path / "test.sha256").write_text(f"{digest}  test.jsonl\n", encoding="utf-8")
    assert sha256_of(tmp_path / "test.jsonl") == digest
    assert [r.id for r in read_split("test", tmp_path)] == ["te-0001"]


def test_refuses_test_when_hash_differs(tmp_path):
    write(tmp_path / "test.jsonl", "not even json")
    (tmp_path / "test.sha256").write_text("0" * 64 + "\n", encoding="utf-8")
    with pytest.raises(HashMismatchError):
        read_split("test", tmp_path)


def test_refuses_test_without_hash_file(tmp_path):
    write(tmp_path / "test.jsonl", "not even json")
    with pytest.raises(HashMismatchError):
        read_split("test", tmp_path)


def test_unknown_split_fails(tmp_path):
    with pytest.raises(KeyError):
        read_split("dev", tmp_path)


def test_reads_test_followup_only_when_its_own_hash_matches(tmp_path):
    write(tmp_path / "test_followup.jsonl", record("te-0001", "te-joke"))
    with pytest.raises(HashMismatchError):
        read_split("test_followup", tmp_path)
    digest = hashlib.sha256((tmp_path / "test_followup.jsonl").read_bytes()).hexdigest()
    (tmp_path / "test.sha256").write_text(f"{digest}  test_followup.jsonl\n", encoding="utf-8")
    with pytest.raises(HashMismatchError):
        read_split("test_followup", tmp_path)
    (tmp_path / "test_followup.sha256").write_text(f"{digest}  test_followup.jsonl\n", encoding="utf-8")
    assert [r.id for r in read_split("test_followup", tmp_path)] == ["te-0001"]


@pytest.mark.parametrize("name", ["train_followup", "validation_followup"])
def test_followup_train_and_validation_need_no_hash(tmp_path, name):
    prefix = name[:2]
    write(tmp_path / f"{name}.jsonl", record(f"{prefix}-0501", f"{prefix}-fu-joke"))
    assert [r.id for r in read_split(name, tmp_path)] == [f"{prefix}-0501"]

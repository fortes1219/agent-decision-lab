import hashlib
import json
import re
from collections import Counter
from pathlib import Path

import pytest
import yaml

from src.build_dataset import (
    FOLLOWUP_FILES,
    FOLLOWUP_OUTPUTS,
    FOLLOWUP_TEMPLATES,
    OUTPUTS,
    SLOTS,
    TEMPLATES,
    build,
)
from src.schemas import ACTION_MODELS, Decision, Record

ROOT = Path(__file__).resolve().parent.parent
TARGET_SHARE = {"market_data": 0.35, "retrieve": 0.30, "clarify": 0.20, "out_of_scope": 0.15}
EXPECTED_SIZE = {"train": 500, "validation": 100}


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    out = tmp_path_factory.mktemp("built")
    build(TEMPLATES, SLOTS, out)
    return out


def records(directory, split):
    lines = (directory / f"{split}.jsonl").read_text(encoding="utf-8").split("\n")
    return [Record.model_validate_json(line) for line in lines if line]


def calls(record):
    return Decision.model_validate_json(record.completion).tool_calls


@pytest.mark.parametrize("split", ["train", "validation"])
def test_split_size_and_records(built, split):
    rows = records(built, split)
    assert len(rows) == EXPECTED_SIZE[split]
    prefix = {"train": "tr", "validation": "va"}[split]
    assert [r.id for r in rows] == [f"{prefix}-{n:04d}" for n in range(1, len(rows) + 1)]
    assert {r.source for r in rows} == {"opus-5.5"}
    assert len({r.prompt for r in rows}) == len(rows)
    assert max(len(calls(r)) for r in rows) <= 3


@pytest.mark.parametrize("split", ["train", "validation"])
def test_class_shares_near_target(built, split):
    rows = records(built, split)
    contains = Counter(action for r in rows for action in {call.action for call in calls(r)})
    for action in ACTION_MODELS:
        assert abs(contains[action] / len(rows) - TARGET_SHARE[action]) <= 0.05, action
    compound = sum(1 for r in rows if len(calls(r)) > 1)
    assert compound / len(rows) >= 0.15


def test_groups_do_not_cross_splits(built):
    def slugs(split):
        return {r.group_id.split("-", 1)[1] for r in records(built, split)}

    assert slugs("train").isdisjoint(slugs("validation"))


@pytest.mark.parametrize("split", ["train", "validation"])
def test_gold_company_is_copied_from_prompt(built, split):
    for r in records(built, split):
        for call in calls(r):
            company = getattr(call, "company", None)
            assert company is None or company in r.prompt, r.id


@pytest.mark.parametrize("split", ["train", "validation"])
def test_prompts_do_not_reuse_guide_examples(built, split):
    guide = (ROOT / "datasets" / "LABELING.md").read_text(encoding="utf-8")
    examples = set(re.findall(r"^> (.+)$", guide, re.MULTILINE))
    assert examples
    assert examples.isdisjoint(r.prompt for r in records(built, split))


def test_build_is_deterministic(built, tmp_path):
    build(TEMPLATES, SLOTS, tmp_path)
    for split in EXPECTED_SIZE:
        assert (tmp_path / f"{split}.jsonl").read_bytes() == (built / f"{split}.jsonl").read_bytes()


def test_committed_files_match_a_fresh_build(built):
    # Compare digests only, so a failure never prints record text.
    for split, path in OUTPUTS.items():
        fresh = hashlib.sha256((built / f"{split}.jsonl").read_bytes()).hexdigest()
        committed = hashlib.sha256(path.read_bytes()).hexdigest()
        assert committed == fresh, split


def write_templates(tmp_path, groups, slots=None):
    templates = tmp_path / "templates.yaml"
    templates.write_text(yaml.safe_dump({"seed": 1, "groups": groups}, allow_unicode=True), encoding="utf-8")
    slot_file = tmp_path / "slots.yaml"
    slot_file.write_text(yaml.safe_dump(slots or {"company": ["甲", "乙", "丙"]}, allow_unicode=True), encoding="utf-8")
    return templates, slot_file


def group(name, prompts, calls_, samples=1, split="train"):
    return {"name": name, "split": split, "samples": samples, "prompts": prompts, "calls": calls_}


PRICE = {"action": "market_data", "company": "{company}", "field": "price"}


def test_two_company_slots_get_different_values(tmp_path):
    two = [PRICE, {**PRICE, "company": "{company2}"}]
    templates, slots = write_templates(tmp_path, [group("two", ["{company}和{company2}的股價"], two, samples=3)])
    build(templates, slots, tmp_path)
    for r in records(tmp_path, "train"):
        first, second = (call.company for call in calls(r))
        assert first != second


def test_placeholder_in_gold_must_appear_in_every_prompt(tmp_path):
    templates, slots = write_templates(tmp_path, [group("bad", ["股價多少"], [PRICE])])
    with pytest.raises(ValueError):
        build(templates, slots, tmp_path)


def test_group_without_enough_distinct_prompts_fails(tmp_path):
    templates, slots = write_templates(tmp_path, [group("small", ["{company}股價"], [PRICE], samples=4)])
    with pytest.raises(ValueError):
        build(templates, slots, tmp_path)


def test_duplicate_prompt_across_groups_fails(tmp_path):
    out = {"action": "out_of_scope"}
    templates, slots = write_templates(tmp_path, [group("a", ["講個笑話"], [out]), group("b", ["講個笑話"], [out])])
    with pytest.raises(ValueError):
        build(templates, slots, tmp_path)


def test_duplicate_group_names_fail(tmp_path):
    out = {"action": "out_of_scope"}
    templates, slots = write_templates(tmp_path, [group("a", ["講個笑話"], [out]), group("a", ["唱首歌"], [out])])
    with pytest.raises(ValueError):
        build(templates, slots, tmp_path)


FOLLOWUP_SIZE = {"train": 120, "validation": 24}
FOLLOWUP_KINDS = {"co", "mt", "tm", "many", "cmp", "still", "two"}


@pytest.fixture(scope="module")
def followup(tmp_path_factory):
    out = tmp_path_factory.mktemp("followup")
    build(FOLLOWUP_TEMPLATES, SLOTS, out, FOLLOWUP_OUTPUTS)
    return {split: records(out, Path(output.name).stem) for split, output in FOLLOWUP_OUTPUTS.items()}


@pytest.mark.parametrize("split", ["train", "validation"])
def test_followup_size_ids_and_prompts(followup, split):
    rows = followup[split]
    prefix = {"train": "tr", "validation": "va"}[split]
    first = FOLLOWUP_OUTPUTS[split].first_number
    assert first > EXPECTED_SIZE[split], "ids must not overlap the E1 records"
    assert [r.id for r in rows] == [f"{prefix}-{n:04d}" for n in range(first, first + FOLLOWUP_SIZE[split])]
    assert all(r.group_id.startswith(f"{prefix}-fu-") for r in rows)
    assert all("\n補充：" in r.prompt for r in rows)
    assert len({r.prompt for r in rows}) == len(rows)


@pytest.mark.parametrize("split", ["train", "validation"])
def test_followup_gold_company_is_copied_from_the_prompt(followup, split):
    for r in followup[split]:
        for call in calls(r):
            company = getattr(call, "company", None)
            assert company is None or company in r.prompt, r.id


def test_followup_groups_do_not_cross_splits(followup):
    def slugs(split):
        return {r.group_id.split("-", 1)[1] for r in followup[split]}

    assert slugs("train").isdisjoint(slugs("validation"))


def test_followup_train_covers_every_kind(followup):
    rows = followup["train"]
    kinds = Counter(r.group_id.split("-")[2] for r in rows)
    assert set(kinds) == FOLLOWUP_KINDS
    assert min(kinds.values()) >= 10, kinds
    assert 0.12 <= kinds["still"] / len(rows) <= 0.18
    still = [r for r in rows if r.group_id.split("-")[2] == "still"]
    assert all({call.action for call in calls(r)} == {"clarify"} for r in still)
    assert any(len(calls(r)) > 1 for r in rows if r.group_id.split("-")[2] == "mt"), "several items in one answer"


def test_committed_followup_files_match_a_fresh_build(tmp_path):
    build(FOLLOWUP_TEMPLATES, SLOTS, tmp_path, FOLLOWUP_OUTPUTS)
    for split, path in FOLLOWUP_FILES.items():
        fresh = hashlib.sha256((tmp_path / FOLLOWUP_OUTPUTS[split].name).read_bytes()).hexdigest()
        assert hashlib.sha256(path.read_bytes()).hexdigest() == fresh, split


def test_completion_is_compact_json(tmp_path):
    templates, slots = write_templates(tmp_path, [group("one", ["{company}股價"], [PRICE])])
    build(templates, slots, tmp_path)
    completion = records(tmp_path, "train")[0].completion
    assert completion == json.dumps(json.loads(completion), ensure_ascii=False, separators=(",", ":"))

"""Expand the train templates into the train and validation files under datasets/.

Run from the repository root: uv run python -m src.build_dataset

templates.yaml gives train.jsonl and validation.jsonl, the E1 data. followup.yaml gives
train_followup.jsonl and validation_followup.jsonl: questions followed by the user's answers to a
clarify, numbered after the E1 records so ids stay unique across both builds.
"""

import json
import random
import string
from pathlib import Path
from typing import Literal, NamedTuple

import yaml
from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.schemas import Decision, Record
from src.split import DATASETS, write_split

GENERATION = DATASETS / "generation" / "train"
TEMPLATES = GENERATION / "templates.yaml"
FOLLOWUP_TEMPLATES = GENERATION / "followup.yaml"
SLOTS = GENERATION / "companies.yaml"
SPLIT_PREFIX = {"train": "tr", "validation": "va"}


class Output(NamedTuple):
    name: str
    first_number: int


BASE_OUTPUTS = {"train": Output("train.jsonl", 1), "validation": Output("validation.jsonl", 1)}
FOLLOWUP_OUTPUTS = {"train": Output("train_followup.jsonl", 501), "validation": Output("validation_followup.jsonl", 101)}
BUILDS = ((TEMPLATES, BASE_OUTPUTS), (FOLLOWUP_TEMPLATES, FOLLOWUP_OUTPUTS))
OUTPUTS = {split: DATASETS / output.name for split, output in BASE_OUTPUTS.items()}
FOLLOWUP_FILES = {split: DATASETS / output.name for split, output in FOLLOWUP_OUTPUTS.items()}
SOURCE = "opus-5.5"
ATTEMPTS_PER_SAMPLE = 50
FORMATTER = string.Formatter()


def placeholders(text: str) -> set[str]:
    return {name for _, name, _, _ in FORMATTER.parse(text) if name}


def pool_of(placeholder: str) -> str:
    """`{company2}` draws from the same pool as `{company}`."""
    return placeholder.rstrip("0123456789")


class Group(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(pattern=r"^[a-z0-9][a-z0-9-]*$")
    split: Literal["train", "validation"]
    samples: int = Field(gt=0)
    prompts: list[str] = Field(min_length=1)
    calls: list[dict] = Field(min_length=1, max_length=3)

    @model_validator(mode="after")
    def gold_placeholders_in_every_prompt(self) -> "Group":
        needed = set().union(*(placeholders(v) for call in self.calls for v in call.values() if isinstance(v, str)))
        for prompt in self.prompts:
            if not needed <= placeholders(prompt):
                raise ValueError(f"group {self.name}: a prompt lacks {sorted(needed - placeholders(prompt))}")
        return self


class Templates(BaseModel):
    model_config = ConfigDict(extra="forbid")

    seed: int
    slots: dict[str, list[str]] = {}
    groups: list[Group]

    @model_validator(mode="after")
    def unique_group_names(self) -> "Templates":
        names = [group.name for group in self.groups]
        if len(set(names)) != len(names):
            raise ValueError("group names repeat")
        return self


def draw(rng: random.Random, names: set[str], slots: dict[str, list[str]]) -> dict[str, str]:
    values: dict[str, str] = {}
    for name in sorted(names):
        taken = {value for other, value in values.items() if pool_of(other) == pool_of(name)}
        values[name] = rng.choice([value for value in slots[pool_of(name)] if value not in taken])
    return values


def fill(call: dict, values: dict[str, str]) -> dict:
    return {key: value.format_map(values) if isinstance(value, str) else value for key, value in call.items()}


def expand(group: Group, slots: dict[str, list[str]], seed: int) -> list[tuple[str, Decision]]:
    rng = random.Random(f"{seed}:{group.name}")
    samples: dict[str, Decision] = {}
    for attempt in range(group.samples * ATTEMPTS_PER_SAMPLE):
        if len(samples) == group.samples:
            break
        template = group.prompts[attempt % len(group.prompts)]
        values = draw(rng, placeholders(template), slots)
        prompt = template.format_map(values)
        if prompt not in samples:
            samples[prompt] = Decision.model_validate({"tool_calls": [fill(call, values) for call in group.calls]})
    if len(samples) < group.samples:
        raise ValueError(f"group {group.name}: {len(samples)} distinct prompts for {group.samples} samples")
    return list(samples.items())


def completion_text(decision: Decision) -> str:
    return json.dumps(decision.model_dump(mode="json"), ensure_ascii=False, separators=(",", ":"))


def build(templates_path: Path, slots_path: Path, out_dir: Path, outputs: dict[str, Output] = BASE_OUTPUTS) -> None:
    """Slot values come from slots_path, plus the templates file's own `slots` for pools only it uses."""
    templates = Templates.model_validate(yaml.safe_load(templates_path.read_text(encoding="utf-8")))
    slots = yaml.safe_load(slots_path.read_text(encoding="utf-8")) | templates.slots
    splits: dict[str, list[Record]] = {split: [] for split in SPLIT_PREFIX}
    for group in templates.groups:
        rows = splits[group.split]
        prefix = SPLIT_PREFIX[group.split]
        seen = {row.prompt for row in rows}
        for prompt, decision in expand(group, slots, templates.seed):
            if prompt in seen:
                raise ValueError(f"group {group.name}: prompt repeats another group in {group.split}")
            rows.append(
                Record(
                    id=f"{prefix}-{outputs[group.split].first_number + len(rows):04d}",
                    group_id=f"{prefix}-{group.name}",
                    source=SOURCE,
                    prompt=prompt,
                    completion=completion_text(decision),
                )
            )
    for split, rows in splits.items():
        write_split(rows, out_dir / outputs[split].name)


if __name__ == "__main__":
    for templates_path, outputs in BUILDS:
        build(templates_path, SLOTS, DATASETS, outputs)

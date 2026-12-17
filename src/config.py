"""Pydantic models for the YAML files under configs/, and their translation into library arguments.

The translations return plain dicts, so they are tested without torch, trl or peft installed.
"""

import math
from collections.abc import Sequence
from pathlib import Path
from typing import Annotated, Literal, TypeVar

import yaml
from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.metrics import METRICS, percentile

Strict = ConfigDict(extra="forbid")
Model = TypeVar("Model", bound=BaseModel)


def read_yaml(path: Path) -> dict:
    return yaml.safe_load(Path(path).read_text(encoding="utf-8"))


def load_config(path: Path, model: type[Model]) -> Model:
    return model.model_validate(read_yaml(path))


def merge(base: dict, override: dict) -> dict:
    """Override nested keys; every other key keeps its base value."""
    merged = dict(base)
    for key, value in override.items():
        nested = isinstance(value, dict) and isinstance(base.get(key), dict)
        merged[key] = merge(base[key], value) if nested else value
    return merged


class Cell(BaseModel):
    model_config = Strict
    label: str
    runs: Annotated[list[str], Field(min_length=1)]


class Comparison(BaseModel):
    model_config = Strict
    baseline: str
    candidate: str


class BootstrapSettings(BaseModel):
    model_config = Strict
    resamples: Annotated[int, Field(ge=1)] = 1000
    seed: int = 0


class ExperimentConfig(BaseModel):
    """Which runs fill which cell, and which cell pairs the report compares."""

    model_config = Strict
    name: str
    split: Literal["train", "validation", "test", "test_followup"]
    metrics: Annotated[list[str], Field(min_length=1)]
    cells: Annotated[dict[str, Cell], Field(min_length=1)]
    comparisons: list[Comparison]
    bootstrap: BootstrapSettings = BootstrapSettings()

    @model_validator(mode="after")
    def names_resolve(self) -> "ExperimentConfig":
        unknown = [name for name in self.metrics if name not in METRICS]
        if unknown:
            raise ValueError(f"unknown metrics: {unknown}")
        runs = [run for cell in self.cells.values() for run in cell.runs]
        if len(runs) != len(set(runs)):
            raise ValueError("a run belongs to more than one cell")
        for comparison in self.comparisons:
            if {comparison.baseline, comparison.candidate} - set(self.cells):
                raise ValueError(f"comparison names an unknown cell: {comparison}")
            if comparison.baseline == comparison.candidate:
                raise ValueError(f"comparison of a cell with itself: {comparison}")
        return self


Fraction = Annotated[float, Field(ge=0.0, lt=1.0)]
Positive = Annotated[int, Field(ge=1)]


class ModelSettings(BaseModel):
    model_config = Strict
    name: str
    revision: Annotated[str, Field(pattern=r"^[0-9a-f]{40}$")]


class LoraSettings(BaseModel):
    model_config = Strict
    r: Positive
    alpha: Positive
    dropout: Fraction
    target_modules: Annotated[list[str], Field(min_length=1)]


class TrainingSettings(BaseModel):
    model_config = Strict
    epochs: Positive
    max_steps: Positive | None = None
    learning_rate: Annotated[float, Field(gt=0.0)]
    lr_scheduler: Literal["cosine", "linear", "constant_with_warmup"]
    warmup_ratio: Fraction
    batch_size: Positive
    eval_batch_size: Positive
    grad_accum: Positive
    eval_steps: Positive
    save_total_limit: Positive
    logging_steps: Positive
    max_length_cap: Positive
    fp16: bool
    gradient_checkpointing: bool
    train_limit: Positive | None = None
    validation_limit: Positive | None = None


class InferenceSettings(BaseModel):
    model_config = Strict
    max_new_tokens: Positive
    batch_size: Positive


class DataSettings(BaseModel):
    """Split files concatenated for training and for checkpoint selection. The default is E1's data."""

    model_config = Strict
    train: Annotated[list[Literal["train", "train_followup"]], Field(min_length=1)] = ["train"]
    validation: Annotated[list[Literal["validation", "validation_followup"]], Field(min_length=1)] = ["validation"]


class TrainConfig(BaseModel):
    """configs/lora-0.5b.yaml, optionally with configs/smoke.yaml merged over it."""

    model_config = Strict
    model: ModelSettings
    data: DataSettings = DataSettings()
    lora: LoraSettings
    training: TrainingSettings
    inference: InferenceSettings

    def sft_kwargs(self, output_dir: Path, max_length: int, seed: int) -> dict:
        """Arguments for trl.SFTConfig. Checkpoints are saved at every evaluation, and the one with
        the lowest validation loss is loaded back at the end, so the saved adapter is the best one."""
        t = self.training
        return {
            "output_dir": str(output_dir),
            "num_train_epochs": t.epochs,
            "max_steps": t.max_steps or -1,
            "per_device_train_batch_size": t.batch_size,
            "per_device_eval_batch_size": t.eval_batch_size,
            "gradient_accumulation_steps": t.grad_accum,
            "learning_rate": t.learning_rate,
            "lr_scheduler_type": t.lr_scheduler,
            # transformers 5 has no warmup_ratio; a float below 1 in warmup_steps is a ratio.
            "warmup_steps": t.warmup_ratio,
            "fp16": t.fp16,
            "bf16": False,
            "gradient_checkpointing": t.gradient_checkpointing,
            "eval_strategy": "steps",
            "eval_steps": t.eval_steps,
            "save_strategy": "steps",
            "save_steps": t.eval_steps,
            "save_total_limit": t.save_total_limit,
            "load_best_model_at_end": True,
            "metric_for_best_model": "eval_loss",
            "greater_is_better": False,
            "logging_steps": t.logging_steps,
            "seed": seed,
            "data_seed": seed,
            "max_length": max_length,
            "completion_only_loss": True,
            "packing": False,
            "report_to": "none",
        }

    def lora_kwargs(self) -> dict:
        """Arguments for peft.LoraConfig."""
        return {
            "r": self.lora.r,
            "lora_alpha": self.lora.alpha,
            "lora_dropout": self.lora.dropout,
            "target_modules": list(self.lora.target_modules),
            "bias": "none",
            "task_type": "CAUSAL_LM",
        }

    def generation_kwargs(self) -> dict:
        """Greedy decoding for every E1 cell. Used to build a fresh GenerationConfig, so the sampling
        settings and repetition penalty in the model's own generation_config.json never apply."""
        return {"do_sample": False, "num_beams": 1, "repetition_penalty": 1.0, "max_new_tokens": self.inference.max_new_tokens}


def load_train_config(path: Path, *overrides: Path) -> TrainConfig:
    data = read_yaml(path)
    for override in overrides:
        data = merge(data, read_yaml(override))
    return TrainConfig.model_validate(data)


def max_length_for(lengths: Sequence[int], cap: int) -> int:
    """The 99th percentile of tokenized example lengths, rounded up, at most cap."""
    return min(math.ceil(percentile(sorted(lengths), 0.99)), cap)

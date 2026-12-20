"""Read what the dashboard is built from, validating at the boundary and logging every file's SHA-256.

Everything is read through a `Reader`, which remembers each source file and its hash for the
manifest. Dataset splits go through src.split.read_split, so test splits are checked against their
frozen SHA-256 before they are read. Errors name the file and the reason, never an item's text.
"""

import csv
import hashlib
import json
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated, Literal, TypeVar

import yaml
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, ValidationError

from src.config import ExperimentConfig, TrainConfig
from src.dashboard.contract import HumanReview
from src.evaluate import Prediction
from src.schemas import Record
from src.split import SPLIT_FILES, HashMismatchError, read_split

M = TypeVar("M", bound=BaseModel)

ROOT = Path(__file__).resolve().parent.parent.parent
CONFIG = Path("configs/dashboard/dashboard.yaml")
FINDINGS = Path("configs/dashboard/findings.yaml")


class SourceError(Exception):
    """A source file is missing, unreadable or inconsistent. The message names the file and the reason."""


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


Pair = tuple[str, str]


class GridRowConfig(Strict):
    label: str
    cells: list[str]


class GridConfig(Strict):
    experiment: str
    columns: list[str]
    rows: list[GridRowConfig]
    comparisons: list[Pair]


class AblationConfig(Strict):
    experiment: str
    pair: Pair
    title: str
    question: str
    notes: list[str] = []
    changes: Pair | None = None


class CaseDefaultConfig(Strict):
    experiment: str
    pair: Pair
    seed: int
    status: Literal["regressed", "improved", "both_right", "both_wrong"]


class SubsetConfig(Strict):
    id: str
    split: Literal["test", "test_followup"]
    group_id: str
    experiment: str
    pair: Pair


class ShowcaseItemConfig(Strict):
    seed: int
    item: str


class ShowcaseConfig(Strict):
    experiment: str
    pair: Pair
    featured: ShowcaseItemConfig
    regressed: ShowcaseItemConfig


class TeachingConfig(Strict):
    item: str
    note: str


class ShortcutConfig(Strict):
    item: str
    label: str


class GuideConfig(Strict):
    teaching: TeachingConfig
    versions: dict[int, str]
    shortcuts: list[ShortcutConfig]
    examples: dict[Literal["market_data", "retrieve", "clarify", "out_of_scope"], str]


class CasesConfig(Strict):
    default: CaseDefaultConfig
    all_seeds_regressed: list[tuple[str, str, str]]
    subsets: list[SubsetConfig]


class ConfusionConfig(Strict):
    left: str
    right: str


class TrainingTabConfig(Strict):
    id: str
    label: str
    runs: list[str] = Field(min_length=1)


class ResourcesConfig(Strict):
    speed: str
    batch: list[str]
    first_in_percentiles: Literal["included", "excluded", "unknown"]


class DatasetConfig(Strict):
    generation: str
    human_review: HumanReview


class PrimaryConfig(Strict):
    experiment: str
    baseline: str
    candidate: str
    metric: str


class ReproduceConfig(Strict):
    title: str
    needs: str
    commands: list[str] = Field(min_length=1)


def plain(name: str) -> str:
    """A name for the plain-language screens, which never say LoRA (spec section 2, rule 7)."""
    if "LoRA" in name:
        raise ValueError("a plain name does not say LoRA")
    return name


class DashboardConfig(Strict):
    repository: str
    experiments: list[str] = Field(min_length=1)
    training_runs: dict[str, str | None]
    primary: PrimaryConfig
    cell_labels: dict[str, dict[str, str]]
    plain_labels: dict[str, dict[str, Annotated[str, AfterValidator(plain)]]]
    grid: GridConfig
    ablations: list[AblationConfig]
    raw_output_agreement: list[tuple[str, str, str]]
    not_run: list[str]
    showcase: ShowcaseConfig
    guide: GuideConfig
    cases: CasesConfig
    confusion: ConfusionConfig
    training: list[TrainingTabConfig]
    resources: ResourcesConfig
    datasets: dict[str, DatasetConfig]
    reproduce: list[ReproduceConfig]


def comparison_id(experiment: str, baseline: str, candidate: str) -> str:
    return f"{experiment}-{baseline}..{experiment}-{candidate}"


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def git_head(root: Path) -> tuple[str, bool]:
    """The commit checked out, and whether tracked files have changes not yet committed."""
    try:
        head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=root, capture_output=True, text=True, check=True)
        status = subprocess.run(
            ["git", "status", "--porcelain", "--untracked-files=no"], cwd=root, capture_output=True, text=True, check=True
        )
    except subprocess.CalledProcessError:
        raise SourceError("--root is not a git checkout with a commit; the manifest records the exporter's commit") from None
    return head.stdout.strip(), bool(status.stdout.strip())


class LossRow(Strict):
    step: int
    epoch: float
    loss: float | None
    eval_loss: float | None
    grad_norm: float | None
    learning_rate: float | None


def optional_float(text: str) -> float | None:
    return float(text) if text.strip() else None


@dataclass
class Reader:
    """Reads source files relative to root and logs each one's repo-relative path and SHA-256."""

    root: Path
    hashes: dict[str, str] = field(default_factory=dict)
    splits: dict[str, list[Record]] = field(default_factory=dict)

    @property
    def datasets(self) -> Path:
        return self.root / "datasets"

    def relative(self, path: Path) -> str:
        return path.resolve().relative_to(self.root.resolve()).as_posix()

    def raw(self, path: Path) -> bytes:
        full = self.root / path
        if not full.is_file():
            raise SourceError(f"{path.as_posix()}: missing")
        data = full.read_bytes()
        self.hashes[self.relative(full)] = sha256_bytes(data)
        return data

    def text(self, path: Path) -> str:
        return self.raw(path).decode("utf-8")

    def json(self, path: Path) -> dict:
        try:
            return json.loads(self.text(path))
        except json.JSONDecodeError as error:
            raise SourceError(f"{path.as_posix()}: not JSON (line {error.lineno})") from None

    def yaml(self, path: Path) -> dict:
        try:
            return yaml.safe_load(self.text(path))
        except yaml.YAMLError:
            raise SourceError(f"{path.as_posix()}: not YAML") from None

    def model(self, path: Path, model: type[M], data: dict | None = None) -> M:
        try:
            return model.model_validate(self.yaml(path) if data is None else data)
        except ValidationError as error:
            fields = sorted({".".join(map(str, e["loc"])) for e in error.errors()})
            raise SourceError(f"{path.as_posix()}: does not match {model.__name__} at {', '.join(fields)}") from None

    def config(self) -> DashboardConfig:
        return self.model(CONFIG, DashboardConfig)

    def experiment_config(self, name: str) -> ExperimentConfig:
        return self.model(Path("configs/experiments") / f"{name}.yaml", ExperimentConfig)

    def report(self, name: str) -> dict:
        return self.json(Path("results") / name / "report.json")

    def metrics(self, run: str) -> dict:
        return self.json(Path("results") / run / "metrics.json")

    def env(self, run: str) -> dict:
        return self.json(Path("results") / run / "env.json")

    def train_config(self, run: str) -> TrainConfig:
        return self.model(Path("results") / run / "config.yaml", TrainConfig)

    def has_run_config(self, run: str) -> bool:
        return (self.root / "results" / run / "config.yaml").is_file()

    def predictions(self, run: str) -> dict[str, str]:
        path = Path("results") / run / "predictions.jsonl"
        lines = [line for line in self.text(path).split("\n") if line.strip()]
        try:
            rows = [Prediction.model_validate_json(line) for line in lines]
        except ValidationError:
            raise SourceError(f"{path.as_posix()}: a row does not match Prediction") from None
        outputs = {row.id: row.output for row in rows}
        if len(outputs) != len(rows):
            raise SourceError(f"{path.as_posix()}: repeated item id")
        return outputs

    def loss(self, run: str) -> list[LossRow]:
        path = Path("results") / run / "loss.csv"
        rows = list(csv.DictReader(self.text(path).splitlines()))
        try:
            return [
                LossRow(
                    step=int(row["step"]),
                    epoch=float(row["epoch"]),
                    **{name: optional_float(row[name]) for name in ("loss", "eval_loss", "grad_norm", "learning_rate")},
                )
                for row in rows
            ]
        except (KeyError, ValueError):
            raise SourceError(f"{path.as_posix()}: unexpected columns or values") from None

    def split(self, name: str) -> list[Record]:
        """A dataset split, read once per Reader; a test split is hash-checked by read_split."""
        if name in self.splits:
            return self.splits[name]
        path = self.datasets / SPLIT_FILES[name]
        if not path.is_file():
            raise SourceError(f"datasets/{SPLIT_FILES[name]}: missing")
        try:
            records = read_split(name, self.datasets)
        except HashMismatchError as error:
            raise SourceError(f"datasets/{SPLIT_FILES[name]}: {error}") from None
        except ValidationError:
            raise SourceError(f"datasets/{SPLIT_FILES[name]}: a row does not match Record") from None
        ids = [record.id for record in records]
        if len(ids) != len(set(ids)):
            raise SourceError(f"datasets/{SPLIT_FILES[name]}: repeated item id")
        self.hashes[f"datasets/{SPLIT_FILES[name]}"] = sha256_bytes(path.read_bytes())
        self.splits[name] = records
        return records

    def split_sha256(self, name: str) -> str:
        self.split(name)
        return self.hashes[f"datasets/{SPLIT_FILES[name]}"]

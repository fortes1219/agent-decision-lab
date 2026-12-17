"""Score one run: results/<run_id>/predictions.jsonl against a gold split, into metrics.json.

    uv run python -m src.evaluate --run results/<run_id> --split test

The test split is read through src.split, which checks datasets/test.sha256 first.
"""

import argparse
import json
import math
from pathlib import Path

from pydantic import BaseModel, ConfigDict

from src.metrics import METRICS, Sample, compute, interval, per_class
from src.schemas import Record
from src.split import DATASETS, SPLIT_FILES, read_split

PREDICTIONS = "predictions.jsonl"
METRICS_FILE = "metrics.json"


class Prediction(BaseModel):
    """One raw model output, kept as generated."""

    model_config = ConfigDict(extra="forbid")
    id: str
    output: str


def read_predictions(path: Path) -> list[Prediction]:
    lines = path.read_text(encoding="utf-8").split("\n")
    return [Prediction.model_validate_json(line) for line in lines if line.strip()]


def write_predictions(predictions: list[Prediction], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write("".join(p.model_dump_json() + "\n" for p in predictions))


def load_pairs(run_dir: Path, split: str, datasets: Path = DATASETS) -> list[tuple[Record, str]]:
    """Pair each gold record with its raw prediction, in gold order."""
    gold = read_split(split, datasets)
    predictions = read_predictions(run_dir / PREDICTIONS)
    outputs = {p.id: p.output for p in predictions}
    if len(outputs) != len(predictions) or outputs.keys() != {r.id for r in gold}:
        raise ValueError(f"{run_dir.name}: predictions must have exactly one row per {split} record")
    return [(record, outputs[record.id]) for record in gold]


def load_samples(run_dir: Path, split: str, datasets: Path = DATASETS) -> list[Sample]:
    return [Sample.from_texts(record.completion, output) for record, output in load_pairs(run_dir, split, datasets)]


def nan_to_none(value):
    """JSON has no NaN; an undefined metric is written as null."""
    if isinstance(value, dict):
        return {k: nan_to_none(v) for k, v in value.items()}
    if isinstance(value, list):
        return [nan_to_none(v) for v in value]
    return None if isinstance(value, float) and math.isnan(value) else value


def evaluate(
    run_dir: Path, split: str, datasets: Path = DATASETS, resamples: int = 1000, seed: int = 0
) -> dict:
    samples = load_samples(run_dir, split, datasets)
    result = nan_to_none(
        {
            "split": split,
            "count": len(samples),
            "metrics": compute(samples),
            "intervals": {name: interval(samples, metric, resamples, seed) for name, metric in METRICS.items()},
            "per_class": per_class(samples),
        }
    )
    text = json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    (run_dir / METRICS_FILE).write_text(text, encoding="utf-8", newline="\n")
    return result


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--run", type=Path, required=True, help="results/<run_id> holding predictions.jsonl")
    parser.add_argument("--split", choices=SPLIT_FILES, required=True)
    parser.add_argument("--resamples", type=int, default=1000)
    args = parser.parse_args(argv)
    result = evaluate(args.run, args.split, resamples=args.resamples)
    print(json.dumps(result["metrics"], indent=2))


if __name__ == "__main__":
    main()

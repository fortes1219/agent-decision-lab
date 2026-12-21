"""Recompute the talk's scores from the exported labels and saved model outputs.

Run from the repository root with uv run --no-sync python -m slides.tests.verify_scores.
This optional check uses the project's scorer and never opens the original dataset.
"""

import json
import math
from collections import defaultdict
from pathlib import Path

from src.evaluate import read_predictions
from src.metrics import METRICS, Sample, bootstrap, compute
from src.schemas import ACTION_MODELS

PUBLIC = Path("dashboard/public/data")
EXACT = "tool_call_set_exact_match"
INTERVALS = {
    "e1-B..e1-D": [EXACT],
    "e1-C..e1-D": [EXACT, "json_validity"],
    "followup-old..followup-new": [EXACT, "false_tool_call_rate"],
    "followup-regression-old..followup-regression-new": [EXACT],
    "e6a-ft-f16..e6a-ft-q4": [EXACT],
}


def read(path: Path) -> dict:
    return json.loads(path.read_bytes())


def score_runs() -> dict[str, list[Sample]]:
    # Retain the published order so the seeded bootstrap draws the same items.
    records = defaultdict(list)
    for item in read(PUBLIC / "cases/index.json")["items"]:
        row = read(PUBLIC / item["detail"])
        # The export pads unused fields with null. Restore just the fields in
        # the actual schema, including a nullable company on retrieve.
        calls = [
            {key: call[key] for key in ACTION_MODELS[call["action"]].model_fields}
            for call in row["gold"]
        ]
        gold = json.dumps({"tool_calls": calls})
        for run, prediction in row["runs"].items():
            records[run].append((row["item_id"], gold, prediction["output"], item["runs"][run]))

    runs = {}
    for run, rows in records.items():
        folder = Path("results") / run
        raw = read_predictions(folder / "predictions.jsonl")
        outputs = {p.id: p.output for p in raw}
        assert len(outputs) == len(raw) == len(rows), run
        assert outputs == {item_id: text for item_id, _, text, _ in rows}, run
        samples = []
        for item_id, gold, _, expected in rows:
            sample = Sample.from_texts(gold, outputs[item_id])
            assert sample.valid == expected["valid"], (run, item_id)
            assert bool(METRICS[EXACT]([sample])) == expected["exact"], (run, item_id)
            samples.append(sample)
        saved = read(folder / "metrics.json")["metrics"]
        for name, value in compute(samples).items():
            target = saved[name]
            assert math.isnan(value) if target is None else math.isclose(value, target), (run, name)
        runs[run] = samples
    return runs


def main() -> None:
    runs = score_runs()
    report = read(PUBLIC / "experiments.json")
    comparisons = {row["id"]: row for row in report["comparisons"]}
    experiments = {row["id"]: row for row in report["experiments"]}
    for comparison, names in INTERVALS.items():
        pair = comparisons[comparison]
        cells = {row["id"]: row["runs"] for row in experiments[pair["experiment"]]["cells"]}
        baseline = [runs[name] for name in cells[pair["baseline"]]]
        candidate = [runs[name] for name in cells[pair["candidate"]]]
        for name in names:
            expected = next(m for m in pair["metrics"] if m["metric"] == name)
            result = bootstrap(baseline, candidate, METRICS[name], pair["resamples"], pair["bootstrap_seed"])
            for field in ("low", "high", "valid_resamples"):
                assert math.isclose(result[field], expected[field]), (comparison, name, field)
            print(comparison, name, f"[{result['low'] * 100:.2f}, {result['high'] * 100:.2f}]")
    print(f"{len(runs)} runs, {sum(map(len, runs.values()))} predictions verified")


if __name__ == "__main__":
    main()

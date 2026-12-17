"""DeepEval metrics that call the same pure functions as src.metrics, one test case at a time.

    uv run python -m src.deepeval_metrics --split test --run results/e1-a --run results/e1-b

Scores every case of each run with DecisionMetric.measure() and writes results/<run_id>/deepeval.json.
It does not call deepeval.evaluate(), which would upload results when logged in to Confident AI.

Needs the train extra. Telemetry is switched off before deepeval is imported: on import, deepeval
2.9.3 otherwise sets up analytics and looks up the machine's public IP (deepeval/telemetry.py:57).
"""

import argparse
import json
import math
import os
from importlib.metadata import version
from pathlib import Path

os.environ["DEEPEVAL_TELEMETRY_OPT_OUT"] = "YES"

from deepeval.metrics import BaseMetric  # noqa: E402
from deepeval.test_case import LLMTestCase, LLMTestCaseParams  # noqa: E402

from src.evaluate import load_pairs, nan_to_none  # noqa: E402
from src.metrics import METRICS, Sample, ratio  # noqa: E402
from src.split import DATASETS, SPLIT_FILES  # noqa: E402

DEEPEVAL_FILE = "deepeval.json"

LOWER_IS_BETTER = {"false_tool_call_rate"}


class DecisionMetric(BaseMetric):
    """One registry metric on one test case: actual_output is the raw model output, expected_output
    the gold completion. A metric with no denominator for the case scores NaN and is skipped."""

    _required_params = [LLMTestCaseParams.ACTUAL_OUTPUT, LLMTestCaseParams.EXPECTED_OUTPUT]

    def __init__(self, name: str, threshold: float | None = None):
        self.metric = METRICS[name]
        self.name = name
        self.lower_is_better = name in LOWER_IS_BETTER
        self.threshold = threshold if threshold is not None else (0.0 if self.lower_is_better else 1.0)
        self.async_mode = False

    def measure(self, test_case: LLMTestCase, *args, **kwargs) -> float:
        self.score = self.metric([Sample.from_texts(test_case.expected_output, test_case.actual_output)])
        self.skipped = math.isnan(self.score)
        passed = self.score <= self.threshold if self.lower_is_better else self.score >= self.threshold
        self.success = not self.skipped and passed
        return self.score

    async def a_measure(self, test_case: LLMTestCase, *args, **kwargs) -> float:
        return self.measure(test_case)

    def is_successful(self) -> bool:
        return bool(self.success)

    @property
    def __name__(self):
        return self.name


def score_cases(cases: list[LLMTestCase], name: str) -> dict:
    """Per-case DeepEval scores of one metric. mean_score averages the cases the metric defines,
    so for ratio metrics it can differ from the pooled value in metrics.json."""
    metric = DecisionMetric(name)
    scores, passed = [], 0
    for case in cases:
        metric.measure(case)
        scores += [] if metric.skipped else [metric.score]
        passed += metric.is_successful()
    return {
        "scored": len(scores),
        "skipped": len(cases) - len(scores),
        "pass_rate": ratio(passed, len(scores)),
        "mean_score": ratio(sum(scores), len(scores)),
        "threshold": metric.threshold,
    }


def score_run(run_dir: Path, split: str, datasets: Path = DATASETS) -> dict:
    cases = [
        LLMTestCase(input=record.prompt, actual_output=output, expected_output=record.completion)
        for record, output in load_pairs(run_dir, split, datasets)
    ]
    result = {
        "split": split,
        "count": len(cases),
        "deepeval": version("deepeval"),
        "telemetry_opt_out": os.environ["DEEPEVAL_TELEMETRY_OPT_OUT"],
        "metrics": {name: score_cases(cases, name) for name in METRICS},
    }
    (run_dir / DEEPEVAL_FILE).write_text(
        json.dumps(nan_to_none(result), indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8", newline="\n"
    )
    return result


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--run", type=Path, action="append", required=True, help="results/<run_id>; repeat it")
    parser.add_argument("--split", choices=SPLIT_FILES, required=True)
    args = parser.parse_args(argv)
    for run_dir in args.run:
        metrics = score_run(run_dir, args.split)["metrics"]
        print(run_dir.name, json.dumps({name: m["pass_rate"] for name, m in metrics.items()}))


if __name__ == "__main__":
    main()

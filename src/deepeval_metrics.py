"""DeepEval metrics that call the same pure functions as src.metrics, one test case at a time.

Needs the train extra. Telemetry is switched off before deepeval is imported: on import, deepeval
2.9.3 otherwise sets up analytics and looks up the machine's public IP (deepeval/telemetry.py:57).
"""

import math
import os

os.environ["DEEPEVAL_TELEMETRY_OPT_OUT"] = "YES"

from deepeval.metrics import BaseMetric  # noqa: E402
from deepeval.test_case import LLMTestCase, LLMTestCaseParams  # noqa: E402

from src.metrics import METRICS, Sample  # noqa: E402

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

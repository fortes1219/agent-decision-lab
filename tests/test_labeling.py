import re
from pathlib import Path

import pytest

from src.schemas import ACTION_MODELS, Decision

GUIDE = Path(__file__).resolve().parent.parent / "datasets" / "LABELING.md"
EXAMPLES = re.findall(r"```json\n(.*?)\n```", GUIDE.read_text(encoding="utf-8"), re.DOTALL)


def test_guide_has_examples():
    assert len(EXAMPLES) >= len(ACTION_MODELS)


@pytest.mark.parametrize("example", EXAMPLES)
def test_every_example_is_a_valid_decision(example):
    Decision.model_validate_json(example)


def test_examples_cover_every_action():
    actions = {
        call.action
        for example in EXAMPLES
        for call in Decision.model_validate_json(example).tool_calls
    }
    assert actions == set(ACTION_MODELS)

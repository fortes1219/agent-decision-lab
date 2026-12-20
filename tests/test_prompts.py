import json

from src.prompts import SYSTEM_PROMPT, prompt_messages, to_training_example
from src.schemas import Record, decision_json_schema


def schema_values(node):
    if isinstance(node, dict):
        found = set(node.get("enum", [])) | ({node["const"]} if "const" in node else set())
        return found.union(*(schema_values(child) for child in node.values()))
    if isinstance(node, list):
        return set().union(*(schema_values(child) for child in node))
    return set()


def test_system_prompt_names_every_action_and_enum_value():
    values = schema_values(decision_json_schema())
    assert len(values) == 4 + 3 + 3 + 3  # actions, fields, doc types, missing items
    for value in values:
        assert f'"{value}"' in SYSTEM_PROMPT, value


def test_prompt_messages_are_system_then_user():
    assert prompt_messages("台積電股價") == [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": "台積電股價"},
    ]


def test_training_example_is_conversational_prompt_completion():
    completion = json.dumps({"tool_calls": [{"action": "out_of_scope"}]})
    record = Record(id="tr-0001", group_id="tr-joke", source="opus-5.5", prompt="講個笑話", completion=completion)
    assert to_training_example(record) == {
        "prompt": prompt_messages("講個笑話"),
        "completion": [{"role": "assistant", "content": completion}],
    }

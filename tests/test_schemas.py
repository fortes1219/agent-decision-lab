import json

import pytest
from pydantic import ValidationError

from src.schemas import ACTION_MODELS, Decision, Record, decision_json_schema


def decision(*calls):
    return {"tool_calls": list(calls)}


VOLUME = {"action": "market_data", "company": "台積電", "field": "volume"}
REPORT = {"action": "retrieve", "doc_type": "financial_report", "company": "聯發科"}
NEWS_NO_COMPANY = {"action": "retrieve", "doc_type": "news", "company": None}
ASK_COMPANY = {"action": "clarify", "missing": ["company"]}
OUT = {"action": "out_of_scope"}


@pytest.mark.parametrize(
    "payload",
    [
        decision(VOLUME),
        decision(REPORT),
        decision(NEWS_NO_COMPANY),
        decision(ASK_COMPANY),
        decision(OUT),
        decision({"action": "clarify", "missing": ["company", "time_range", "metric"]}),
        decision(VOLUME, REPORT),
        decision(VOLUME, ASK_COMPANY),
        decision(*({**VOLUME, "company": f"公司{n}"} for n in range(8))),
    ],
)
def test_valid_decisions_pass(payload):
    assert Decision.model_validate(payload).model_dump(mode="json") == payload


@pytest.mark.parametrize(
    "call",
    [
        {**VOLUME, "field": "turnover"},
        {**REPORT, "doc_type": "filing"},
        {"action": "clarify", "missing": []},
        {"action": "clarify", "missing": ["ticker"]},
        {"action": "clarify", "missing": ["company", "company"]},
        {**VOLUME, "ticker": "2330"},
        {"action": "out_of_scope", "reason": "poem"},
        {"action": "buy", "company": "台積電"},
        {"action": "market_data", "field": "price"},
        {**VOLUME, "company": ""},
        {**VOLUME, "company": "   "},
        {**VOLUME, "company": " 台積電"},
        {**VOLUME, "company": '台"積電'},
        {**VOLUME, "company": "台積\\電"},
        {**VOLUME, "company": "台積\n電"},
        {**VOLUME, "company": None},
        {"action": "retrieve", "doc_type": "news"},
        {**REPORT, "company": ""},
    ],
)
def test_invalid_tool_calls_fail(call):
    with pytest.raises(ValidationError):
        Decision.model_validate(decision(call))


@pytest.mark.parametrize(
    "payload",
    [
        decision(),
        decision(*({**VOLUME, "company": f"公司{n}"} for n in range(9))),
        decision(VOLUME, dict(VOLUME)),
        {"tool_calls": [VOLUME], "note": "extra"},
        {"action": "market_data", "company": "台積電", "field": "volume"},
    ],
)
def test_invalid_tool_call_lists_fail(payload):
    with pytest.raises(ValidationError):
        Decision.model_validate(payload)


def test_company_keeps_inner_spaces_and_latin_names():
    for company in ("台 積 電", "TSMC", "Taiwan Semi ", "2330"):
        Decision.model_validate(decision({**VOLUME, "company": company}))


def test_company_schema_uses_one_anchored_pattern():
    # outlines-core skips "pattern" when "minLength" is present, so only the pattern may carry the rule.
    defs = decision_json_schema()["$defs"]
    market = defs["MarketData"]["properties"]["company"]
    retrieve = defs["Retrieve"]["properties"]["company"]["anyOf"][0]
    for company in (market, retrieve):
        assert "minLength" not in company
        assert company["pattern"].startswith("^") and company["pattern"].endswith("$")


def test_same_action_on_two_companies_is_not_a_duplicate():
    payload = decision(VOLUME, {**VOLUME, "company": "聯發科"})
    assert len(Decision.model_validate(payload).tool_calls) == 2


def test_parses_completion_text():
    text = json.dumps(decision(VOLUME), ensure_ascii=False)
    assert Decision.model_validate_json(text).tool_calls[0].company == "台積電"


def test_json_schema_discriminates_on_action_and_caps_tool_calls():
    tool_calls = decision_json_schema()["properties"]["tool_calls"]
    assert tool_calls["minItems"] == 1
    assert tool_calls["maxItems"] == 8
    assert tool_calls["items"]["discriminator"]["propertyName"] == "action"
    assert set(tool_calls["items"]["discriminator"]["mapping"]) == set(ACTION_MODELS)


def test_action_table_keys_match_model_literals():
    for action, model in ACTION_MODELS.items():
        assert model.model_fields["action"].annotation.__args__ == (action,)


def record(**overrides):
    base = {
        "id": "tr-0001",
        "group_id": "tr-mkt-volume-explicit",
        "source": "opus-5.5",
        "prompt": "台積電今天的成交量是多少？",
        "completion": json.dumps(decision(VOLUME), ensure_ascii=False),
    }
    return {**base, **overrides}


@pytest.mark.parametrize(
    "overrides",
    [
        {},
        {"id": "va-0150", "group_id": "va-mkt-volume-explicit"},
        {"id": "te-0001", "group_id": "te-ambiguous-period", "source": "fable-5.2"},
    ],
)
def test_valid_records_pass(overrides):
    Record.model_validate(record(**overrides))


@pytest.mark.parametrize(
    "overrides",
    [
        {"completion": "not json"},
        {"completion": json.dumps(decision())},
        {"completion": json.dumps({"action": "out_of_scope"})},
        {"source": "gpt-4o"},
        {"id": "tr-1"},
        {"id": "xx-0001"},
        {"id": "tr-00001"},
        {"group_id": "mkt-volume-explicit"},
        {"group_id": "va-mkt-volume-explicit"},
        {"group_id": "tr-"},
        {"group_id": "tr-Mkt Volume"},
        {"prompt": ""},
        {"split": "train"},
    ],
)
def test_invalid_records_fail(overrides):
    with pytest.raises(ValidationError):
        Record.model_validate(record(**overrides))

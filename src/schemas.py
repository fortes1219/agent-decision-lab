"""Decision schema shared by gold labels, model output validation and constrained decoding."""

import json
from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

# One anchored pattern and no minLength: outlines-core drops "pattern" when a length bound is
# present. First character is not whitespace; no quote, backslash or control character anywhere.
Company = Annotated[str, Field(pattern=r'^[^\s"\\\x00-\x1f][^"\\\x00-\x1f]*$')]
Missing = Literal["company", "time_range", "metric"]

MAX_TOOL_CALLS = 8


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class MarketData(Strict):
    action: Literal["market_data"]
    company: Company
    field: Literal["price", "volume", "change"]


class Retrieve(Strict):
    action: Literal["retrieve"]
    doc_type: Literal["financial_report", "news", "research"]
    company: Company | None


class Clarify(Strict):
    action: Literal["clarify"]
    missing: list[Missing] = Field(min_length=1, json_schema_extra={"uniqueItems": True})

    @field_validator("missing")
    @classmethod
    def distinct_missing(cls, missing: list[str]) -> list[str]:
        if len(set(missing)) != len(missing):
            raise ValueError("missing has repeated items")
        return missing


class OutOfScope(Strict):
    action: Literal["out_of_scope"]


ACTION_MODELS: dict[str, type[Strict]] = {
    "market_data": MarketData,
    "retrieve": Retrieve,
    "clarify": Clarify,
    "out_of_scope": OutOfScope,
}

ToolCall = Annotated[Union[tuple(ACTION_MODELS.values())], Field(discriminator="action")]


class Decision(Strict):
    tool_calls: list[ToolCall] = Field(min_length=1, max_length=MAX_TOOL_CALLS)

    @field_validator("tool_calls")
    @classmethod
    def distinct_tool_calls(cls, calls: list[Strict]) -> list[Strict]:
        keys = [json.dumps(call.model_dump(), sort_keys=True) for call in calls]
        if len(set(keys)) != len(keys):
            raise ValueError("tool_calls has identical items")
        return calls


def decision_json_schema() -> dict:
    return Decision.model_json_schema()


ID_PATTERN = r"^(tr|va|te)-\d{4}$"
GROUP_ID_PATTERN = r"^(tr|va|te)-[a-z0-9][a-z0-9-]*$"


class Record(Strict):
    id: str = Field(pattern=ID_PATTERN)
    group_id: str = Field(pattern=GROUP_ID_PATTERN)
    source: Literal["opus-5.5", "fable-5.2"]
    prompt: str = Field(min_length=1)
    completion: str

    @field_validator("completion")
    @classmethod
    def completion_is_decision(cls, completion: str) -> str:
        Decision.model_validate_json(completion)
        return completion

    @model_validator(mode="after")
    def group_in_same_split(self) -> "Record":
        if split_of(self.group_id) != split_of(self.id):
            raise ValueError("group_id and id belong to different splits")
        return self


def split_of(identifier: str) -> str:
    return identifier.split("-", 1)[0]

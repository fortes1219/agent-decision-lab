"""Turn configs/dashboard/findings.yaml into findings.json.

Every number in a finding is a reference into an exported document, written `{name}` in the text and
defined under `refs` as `file:path`. A path is `/`-separated; `name[key=value]` picks the list item
whose key equals value, and `name[*]` maps over a list. The written text must not contain a digit
outside the listed literal terms, and a finding's direction must match the interval of the
comparison it cites.
"""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, TypeAdapter

from src.dashboard import contract as K
from src.dashboard.sources import SourceError

PLACEHOLDER = re.compile(r"\{([a-z0-9_]+)\}")
STEP = re.compile(r"^([^\[\]]+)(?:\[(\*|[^=\]]+=[^\]]+)\])?$")
REF_SEGMENT = TypeAdapter(K.RefSegment)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RefConfig(Strict):
    path: str
    format: K.Format


class FindingConfig(Strict):
    id: str
    kind: Literal["headline", "risk", "finding", "limitation", "case_entry"]
    title: str
    body: str = ""
    evidence: K.Evidence | None = None
    direction: K.Verdict | None = None


class FindingsConfig(Strict):
    literal_terms: list[str]
    refs: dict[str, RefConfig]
    findings: list[FindingConfig]


def step(value, token: str):
    match = STEP.match(token)
    if match is None:
        raise KeyError(token)
    name, selector = match.groups()
    value = value[name]
    if selector is None:
        return value
    if selector == "*":
        return list(value)
    key, wanted = selector.split("=", 1)
    found = [item for item in value if str(item.get(key)) == wanted]
    if len(found) != 1:
        raise KeyError(token)
    return found[0]


def resolve(documents: dict[str, dict], ref: str):
    """The value at `file:path`. `[*]` maps the rest of the path over the list."""
    file, _, path = ref.partition(":")
    tokens = path.split("/")

    def walk(value, rest: list[str]):
        if not rest:
            return value
        token, *tail = rest
        picked = step(value, token)
        if token.endswith("[*]"):
            return [walk(item, tail) for item in picked]
        return walk(picked, tail)

    try:
        return walk(documents[file], tokens)
    except (KeyError, TypeError, IndexError):
        raise SourceError(f"configs/dashboard/findings.yaml: reference {ref} does not resolve") from None


def is_number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


# How each format turns a resolved value into the value written to findings.json.
FORMATS = {
    "percent": lambda v: float(v) if is_number(v) else None,
    "pp": lambda v: float(v) if is_number(v) else None,
    "mib": lambda v: float(v) if is_number(v) else None,
    "seconds": lambda v: float(v) if is_number(v) else None,
    "count": lambda v: float(len(v)) if isinstance(v, list) else (float(v) if is_number(v) else None),
    "range": lambda v: [float(min(v)), float(max(v))] if isinstance(v, list) and v and all(map(is_number, v)) else None,
    "text": lambda v: v if isinstance(v, str) else None,
}


def segments(text: str, refs: dict[str, RefConfig], documents: dict) -> list[K.TextSegment | K.RefSegment]:
    parts: list[K.TextSegment | K.RefSegment] = []
    cursor = 0
    for match in PLACEHOLDER.finditer(text):
        if match.start() > cursor:
            parts.append(K.TextSegment(text=text[cursor : match.start()]))
        name = match.group(1)
        if name not in refs:
            raise SourceError(f"configs/dashboard/findings.yaml: {{{name}}} has no entry under refs")
        ref = refs[name]
        value = FORMATS[ref.format](resolve(documents, ref.path))
        if value is None:
            raise SourceError(f"configs/dashboard/findings.yaml: {name} is missing or not a {ref.format} value")
        parts.append(REF_SEGMENT.validate_python({"ref": ref.path, "format": ref.format, "value": value}))
        cursor = match.end()
    if cursor < len(text):
        parts.append(K.TextSegment(text=text[cursor:]))
    return parts


def check_literals(finding: FindingConfig, terms: list[str]) -> None:
    """No number may be typed into a finding; it has to come from a reference."""
    for text in (finding.title, finding.body):
        bare = PLACEHOLDER.sub("", text)
        for term in sorted(terms, key=len, reverse=True):
            bare = bare.replace(term, "")
        if re.search(r"\d", bare):
            raise SourceError(f"configs/dashboard/findings.yaml: {finding.id} has a number typed into its text")


def check_direction(finding: FindingConfig, experiments: dict) -> None:
    evidence = finding.evidence
    if finding.direction is None or evidence is None or evidence.comparison is None or evidence.metric is None:
        return
    comparison = next((c for c in experiments["comparisons"] if c["id"] == evidence.comparison), None)
    if comparison is None:
        raise SourceError(f"configs/dashboard/findings.yaml: {finding.id} cites unknown comparison {evidence.comparison}")
    metric = next((m for m in comparison["metrics"] if m["metric"] == evidence.metric), None)
    if metric is None:
        raise SourceError(
            f"configs/dashboard/findings.yaml: {finding.id} cites metric {evidence.metric}, which {evidence.comparison} does not compare"
        )
    if metric["verdict"] != finding.direction:
        raise SourceError(
            f"configs/dashboard/findings.yaml: {finding.id} says {finding.direction}, the interval says {metric['verdict']}"
        )


def build_findings(config: FindingsConfig, documents: dict[str, dict]) -> K.Findings:
    built = []
    for finding in config.findings:
        check_literals(finding, config.literal_terms)
        check_direction(finding, documents["experiments.json"])
        built.append(
            K.Finding(
                id=finding.id,
                kind=finding.kind,
                title=segments(finding.title, config.refs, documents),
                body=segments(finding.body, config.refs, documents),
                evidence=finding.evidence,
                direction=finding.direction,
            )
        )
    ids = [f.id for f in built]
    if len(ids) != len(set(ids)):
        raise SourceError("configs/dashboard/findings.yaml: repeated finding id")
    return K.Findings(findings=built)

"""The rewrite examples in their items' detail files: each wording measured on the two Q4_K_M models, and the slice
of items shaped like the original (contrast sets, Gardner et al. 2020; CheckList, Ribeiro et al. 2020).

The rewrite file is read only after its SHA-256 matches its frozen .sha256 file. Errors name files
and item ids, never an item's text.
"""

import json
import re
from collections import Counter
from collections.abc import Callable
from pathlib import Path

from src.dashboard import contract as K
from src.dashboard.build import Context
from src.dashboard.sources import SourceError, sha256_bytes
from src.metrics import Sample, parse
from src.schemas import Record

REWRITES = Path("datasets/test_rewrites.jsonl")
REWRITES_HASH = Path("datasets/test_rewrites.sha256")
RUNS = {"base": "rewrites-base-q4", "ft": "rewrites-ft-q4"}
# The same models' stored outputs on the original items, for the rewrites worded exactly as the original.
ORIGINAL_RUNS = {"base": "q-base-q4", "ft": "q-ft-q4"}
SLICE_RUN = "q-ft-q4"

REFERENT = re.compile("它|那家|那間|那檔|那支|那個|這家|這間|這檔|哪家|哪間|另一|別家|上次|剛才|剛剛|之前|同一")
CUE = re.compile("怎麼樣|如何|狀況|表現|分析|好嗎|好不好")


def gold_calls(completion: str) -> list[dict]:
    return json.loads(completion)["tool_calls"]


def only_clarify(calls: list[dict], missing: list[str] | None = None) -> bool:
    single = len(calls) == 1 and calls[0]["action"] == "clarify"
    return single and (missing is None or calls[0]["missing"] == missing)


def has(calls: list[dict], action: str) -> bool:
    return any(call["action"] == action for call in calls)


# Each slice's rule on (gold calls, prompt), first match wins; an item matching none has no slice.
SLICE_RULES: list[tuple[K.SliceId, Callable[[list[dict], str], bool]]] = [
    ("company_referent", lambda calls, prompt: only_clarify(calls, ["company"]) and bool(REFERENT.search(prompt))),
    ("company_bare", lambda calls, prompt: only_clarify(calls, ["company"])),
    ("metric_cue", lambda calls, prompt: only_clarify(calls, ["metric"]) and bool(CUE.search(prompt))),
    ("metric_bare", lambda calls, prompt: only_clarify(calls, ["metric"])),
    ("two_missing", lambda calls, prompt: only_clarify(calls) and len(calls[0]["missing"]) == 2),
    ("multi_oos_first", lambda calls, prompt: len(calls) > 1 and calls[0]["action"] == "out_of_scope"),
    ("multi_oos_later", lambda calls, prompt: len(calls) > 1 and has(calls, "out_of_scope")),
    ("multi_clarify", lambda calls, prompt: len(calls) > 1 and has(calls, "clarify")),
    ("multi_tools", lambda calls, prompt: len(calls) > 1),
]


def slice_of(record: Record) -> K.SliceId | None:
    calls = gold_calls(record.completion)
    return next((slice_id for slice_id, holds in SLICE_RULES if holds(calls, record.prompt)), None)


def read_rewrites(ctx: Context) -> tuple[list[dict], str]:
    data = ctx.reader.raw(REWRITES)
    expected = ctx.reader.text(REWRITES_HASH).split()[0]
    if sha256_bytes(data) != expected:
        raise SourceError(f"{REWRITES.as_posix()} does not match {REWRITES_HASH.name}")
    return [json.loads(line) for line in data.decode("utf-8").splitlines() if line.strip()], expected


def measured(completion: str, output: str, original: str | None) -> K.RewriteRun:
    sample = Sample.from_texts(completion, output)
    decision = parse(output)
    calls = decision.model_dump(mode="json")["tool_calls"] if decision else []
    return K.RewriteRun(
        calls=[K.Call(**call) for call in calls],
        valid=sample.valid,
        exact=Counter(sample.gold) == Counter(sample.prediction),
        reproduced=None if original is None else output == original,
    )


def slice_counts(ctx: Context, slice_id: K.SliceId) -> K.RewriteSlice:
    train = [record for record in ctx.records("train") if slice_of(record) == slice_id]
    test = [scored for scored in ctx.scored[SLICE_RUN] if slice_of(scored.record) == slice_id]
    return K.RewriteSlice(
        id=slice_id,
        train_count=len(train),
        test_exact=sum(scored.exact for scored in test),
        test_total=len(test),
    )


def plain_name(ctx: Context, run: str) -> str:
    """The plain name of the cell that holds a run, as the rest of the page names it."""
    names = [
        ctx.config.plain_labels.get(experiment, {}).get(cell_id)
        for experiment, report in ctx.reports.items()
        for cell_id, cell in report["cells"].items()
        if cell["runs"] == [run]
    ]
    if not names or names[0] is None:
        raise SourceError(f"configs/dashboard/dashboard.yaml: plain_labels has no name for the cell of {run}")
    return names[0]


def rewrite_model(ctx: Context, side: str, digest: str) -> K.RewriteModel:
    env = ctx.reader.env(RUNS[side])
    if env.get("rewrites_sha256") != digest:
        raise SourceError(f"results/{RUNS[side]}/env.json: run on another version of {REWRITES.name}")
    return K.RewriteModel(
        run=RUNS[side], name=plain_name(ctx, ORIGINAL_RUNS[side]), gguf=env["gguf"], gguf_sha256=env["gguf_sha256"]
    )


def rewrites(ctx: Context) -> dict[str, K.RewriteItem]:
    """Each rewritten test item's examples, by item id."""
    items, digest = read_rewrites(ctx)
    test = {record.id: record for record in ctx.records("test")}
    outputs = {side: ctx.reader.predictions(run) for side, run in RUNS.items()}
    originals = {side: ctx.reader.predictions(run) for side, run in ORIGINAL_RUNS.items()}
    unknown = [item["id"] for item in items if item["id"] not in test]
    if unknown:
        raise SourceError(f"{REWRITES.as_posix()} names {', '.join(unknown)}, not items of test")

    def rewrite(item: dict, entry: dict) -> K.Rewrite:
        key = f"{item['id']}:{entry['level']}"
        lacking = [side for side in RUNS if key not in outputs[side]]
        if lacking:
            raise SourceError(f"results/{RUNS[lacking[0]]}/predictions.jsonl: no output for {key}")
        same = entry["prompt"] == test[item["id"]].prompt
        runs = {
            side: measured(entry["completion"], outputs[side][key], originals[side][item["id"]] if same else None)
            for side in RUNS
        }
        return K.Rewrite(
            level=entry["level"],
            prompt=entry["prompt"],
            expected=[K.Call(**call) for call in gold_calls(entry["completion"])],
            same_as_original=same,
            **runs,
        )

    base_env = ctx.reader.env(RUNS["base"])
    slice_env = ctx.reader.env(SLICE_RUN)
    setting = K.RewriteSetting(
        rewrites_sha256=digest,
        environment=base_env["environment"],
        image=base_env["image"],
        base=rewrite_model(ctx, "base", digest),
        ft=rewrite_model(ctx, "ft", digest),
        slice_run=SLICE_RUN,
        slice_environment=f"Windows llama-server {slice_env['llama_cpp']['build']}, {slice_env['cpu']}",
    )

    def item_of(item: dict) -> K.RewriteItem:
        found = slice_of(test[item["id"]])
        return K.RewriteItem(
            tag=item["tag"],
            key=item["key"],
            slice=slice_counts(ctx, found) if found else None,
            setting=setting,
            rewrites=[rewrite(item, entry) for entry in item["rewrites"]],
        )

    return {item["id"]: item_of(item) for item in items}

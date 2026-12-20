"""A made-up repository tree for the dashboard export: datasets, results and configs.

It has the same experiments, runs and config files as the real repository, with a dozen invented
items per split and predictions chosen per run. Two variants give different numbers, for the
frontend's data replacement test. Write both exports with:

    uv run --no-sync python -m tests.dashboard.fixture dashboard/tests/fixtures
"""

import hashlib
import json
import shutil
import sys
from pathlib import Path

import yaml

from src.config import ExperimentConfig, load_config
from src.dashboard.export import build_all, write
from src.dashboard.sources import Reader
from src.evaluate import Prediction, evaluate, write_predictions
from src.report import build_report
from src.schemas import Record
from src.split import write_split

REPO = Path(__file__).resolve().parents[2]
HEAD = ("0" * 40, False)


def call_text(*calls: dict) -> str:
    return json.dumps({"tool_calls": list(calls)}, ensure_ascii=False)


def market(company: str, field: str = "price") -> dict:
    return {"action": "market_data", "company": company, "field": field}


def docs(doc_type: str, company: str | None) -> dict:
    return {"action": "retrieve", "doc_type": doc_type, "company": company}


def ask(*missing: str) -> dict:
    return {"action": "clarify", "missing": list(missing)}


OUT = {"action": "out_of_scope"}

# (question, gold) pairs; every split cycles through them.
QUESTIONS = [
    ("甲公司股價多少", call_text(market("甲公司"))),
    ("乙公司最新財報", call_text(docs("financial_report", "乙公司"))),
    ("那家公司股價", call_text(ask("company"))),
    ("明天會漲嗎", call_text(OUT)),
    ("丙公司成交量和丁公司新聞", call_text(market("丙公司", "volume"), docs("news", "丁公司"))),
    ("戊公司最近漲跌", call_text(ask("time_range"))),
]

SPLITS = {
    "train": ("tr", 7, "opus-5.5"),
    "validation": ("va", 4, "opus-5.5"),
    "train_followup": ("tr", 4, "opus-5.5"),
    "validation_followup": ("va", 2, "opus-5.5"),
    "test": ("te", 12, "fable-5.2"),
    "test_followup": ("te", 6, "fable-5.2"),
}
FIRST_ID = {"train": 1, "validation": 1, "train_followup": 501, "validation_followup": 101, "test": 1, "test_followup": 1}


# Train also cycles through an item with the same action twice, so counting calls and counting items
# give different numbers. Variant b's training split has one more item and other wording, for the
# training library's data replacement test. Only train differs: the scored splits stay the same.
TRAIN_ONLY = [("甲公司和乙公司股價", call_text(market("甲公司"), market("乙公司")))]
TRAIN_B = {"size": 8, "mark": " b"}


def records(split: str, variant: str = "a") -> list[Record]:
    prefix, size, source = SPLITS[split]
    other = variant == "b" and split == "train"
    size, mark = (TRAIN_B["size"], TRAIN_B["mark"]) if other else (size, "")
    questions = QUESTIONS + TRAIN_ONLY if split == "train" else QUESTIONS
    rows = []
    for n in range(size):
        question, gold = questions[n % len(questions)]
        group = f"{prefix}-fx-{split.replace('_', '-')}-{n % 3}"
        if split == "test_followup" and n < 3:
            question, gold, group = f"{question}\n補充：不知道", call_text(ask("company")), "te-fu-still-missing"
        rows.append(Record(id=f"{prefix}-{FIRST_ID[split] + n:04d}", group_id=group, source=source, prompt=f"{question}（{split} {n}{mark}）", completion=gold))
    return rows


# Share of items each run gets right, per variant. Runs of one cell share a value; q-ft-f16 and
# q-ft-q4 also share their outputs, as do their -fu runs.
ACCURACY = {
    "a": {"e1-a": 0.0, "e1-b": 0.25, "e1-c": 0.8, "e1-d": 0.9, "fu-test": 0.85, "fu-old": 0.0, "fu-new": 1.0, "q-base": 0.25, "q-ft": 0.85},
    "b": {"e1-a": 0.1, "e1-b": 0.15, "e1-c": 0.7, "e1-d": 0.75, "fu-test": 0.75, "fu-old": 0.0, "fu-new": 1.0, "q-base": 0.35, "q-ft": 0.7},
}
SYNTAX_ERROR = "not json"
EMPTY = '{"tool_calls": []}'
REPEATED = call_text(market("甲公司"), market("甲公司"))
WRONG = [SYNTAX_ERROR, EMPTY, call_text(OUT), call_text(ask("company")), call_text(market("錯公司")), REPEATED]

# Fixed outputs on the test split for the first screen's comparison, e1 B -> D. GOLD stands for the
# item's own gold answer. Variant a covers both right, both wrong, a syntax error, a schema failure,
# repeated calls, and an improved and a regressed item; variant b shows other items at another seed.
# Each variant's guide shortcuts are one item per status at its showcase seed.
GOLD = None
D_SEEDS = ("e1-d-s17", "e1-d-s42", "e1-d-s1234")
SCENARIOS = {
    "a": {
        "showcase": {"featured": {"seed": 17, "item": "te-0003"}, "regressed": {"seed": 17, "item": "te-0005"}},
        "guide": {
            "teaching": {"item": "tr-0003", "note": "只說那家公司，不知道是哪一家。"},
            "versions": {17: "甲", 42: "乙", 1234: "丙"},
            "shortcuts": [
                {"item": "te-0003", "label": "那家公司股價"},
                {"item": "te-0005", "label": "最近漲跌"},
                {"item": "te-0002", "label": "最新財報"},
                {"item": "te-0001", "label": "甲公司股價"},
            ],
            "examples": {"market_data": "tr-0001", "retrieve": "tr-0002", "clarify": "tr-0003", "out_of_scope": "tr-0004"},
        },
        "outputs": {
            "te-0001": {"e1-b": GOLD, "e1-d-s17": GOLD},
            "te-0002": {"e1-b": SYNTAX_ERROR, "e1-d-s17": EMPTY},
            "te-0003": {"e1-b": call_text(market("那家公司", "change")), **dict.fromkeys(D_SEEDS, GOLD)},
            "te-0004": {"e1-b": REPEATED, "e1-d-s17": GOLD},
            "te-0005": {"e1-b": GOLD, "e1-d-s17": call_text(ask("time_range"))},
        },
    },
    "b": {
        "showcase": {"featured": {"seed": 42, "item": "te-0004"}, "regressed": {"seed": 42, "item": "te-0006"}},
        "guide": {
            "teaching": {"item": "tr-0006", "note": "沒說要看多久的漲跌。"},
            "versions": {17: "一號", 42: "二號", 1234: "三號"},
            "shortcuts": [
                {"item": "te-0004", "label": "兩家公司"},
                {"item": "te-0006", "label": "戊公司"},
                {"item": "te-0002", "label": "乙公司財報"},
                {"item": "te-0003", "label": "那家公司"},
            ],
            "examples": {"market_data": "tr-0005", "retrieve": "tr-0002", "clarify": "tr-0006", "out_of_scope": "tr-0004"},
        },
        "outputs": {
            "te-0004": {"e1-b": call_text(market("明天")), **dict.fromkeys(D_SEEDS, GOLD)},
            "te-0006": {"e1-b": GOLD, "e1-d-s42": call_text(market("戊公司", "change"))},
        },
    },
}


def family(run: str) -> str:
    return next(prefix for prefix in sorted(ACCURACY["a"], key=len, reverse=True) if run.startswith(prefix))


def rank(*parts: str) -> str:
    return hashlib.sha256("/".join(parts).encode()).hexdigest()


def outputs(variant: str, run: str, split: str, rows: list[Record]) -> list[str]:
    fam = family(run)
    shared = run if not fam.startswith("q-") else fam + ("-fu" if run.endswith("-fu") else "")
    order = sorted(range(len(rows)), key=lambda i: rank(variant, shared, rows[i].id))
    right = set(order[: round(ACCURACY[variant][fam] * len(rows))])
    texts = [rows[i].completion if i in right else WRONG[i % len(WRONG)] for i in range(len(rows))]
    fixed = SCENARIOS[variant]["outputs"] if split == "test" else {}
    for i, row in enumerate(rows):
        if run in fixed.get(row.id, {}):
            texts[i] = fixed[row.id][run] or row.completion
    return texts


def write_showcase(configs: Path, variant: str) -> None:
    """The variant's showcase picks and guide settings."""
    path = configs / "dashboard" / "dashboard.yaml"
    config = yaml.safe_load(path.read_text(encoding="utf-8"))
    config["showcase"] |= SCENARIOS[variant]["showcase"]
    config["guide"] = SCENARIOS[variant]["guide"]
    path.write_text(yaml.safe_dump(config, allow_unicode=True, sort_keys=False), encoding="utf-8", newline="\n")


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


TRAINING = {"train-s17": 17, "train-s42": 42, "train-s1234": 1234, "train-fu-s17": 17, "train-fu-s42": 42, "train-fu-s1234": 1234}


def adapter_of(run: str) -> str | None:
    seed = run.rsplit("-s", 1)[-1]
    table = {"e1-c": f"train-s{seed}", "e1-d": f"train-s{seed}", "fu-old": f"train-s{seed}", "fu-new": f"train-fu-s{seed}", "fu-test": f"train-fu-s{seed}"}
    trained = table.get(family(run))
    return None if trained is None else f"results/{trained}/adapter"


def gguf_files(variant: str) -> dict[str, dict]:
    scale = {"a": 1, "b": 2}[variant]
    names = {"base-f16.gguf": 900, "base-q4_k_m.gguf": 300, "ft-f16.gguf": 900, "ft-q4_k_m.gguf": 300}
    return {name: {"name": name, "bytes": size * scale * 2**20, "sha256": rank(variant, name)} for name, size in names.items()}


def write_training(root: Path, variant: str, run: str, seed: int) -> None:
    factor = {"a": 1.0, "b": 1.5}[variant]
    followup = "-fu-" in run
    config = REPO / "configs" / ("lora-0.5b-followup.yaml" if followup else "lora-0.5b.yaml")
    shutil.copyfile(config, root / "results" / run / "config.yaml")
    steps = [5 * n for n in range(1, 9)]
    lines = ["step,epoch,loss,eval_loss,grad_norm,learning_rate"]
    for step in steps:
        eval_loss = f"{factor * 0.5 / step:.6f}" if step % 20 == 0 else ""
        lines.append(f"{step},{step / 40:.2f},{factor / step:.6f},{eval_loss},{factor * (1 + step % 3):.4f},{0.0002 * (1 - step / 45):.8f}")
    (root / "results" / run / "loss.csv").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    write_json(
        root / "results" / run / "env.json",
        {
            "gpu": "Example GPU",
            "seed": seed,
            "training": {
                "max_length": 300 + seed % 7,
                "train_examples": 10 if followup else 6,
                "validation_examples": 6 if followup else 4,
                "truncated_train_examples": 1,
                "best_checkpoint": f"results/{run}/checkpoints/checkpoint-20",
                "best_eval_loss": factor * 0.5 / 20,
                "global_step": 40,
                "peak_vram_bytes": int(factor * 2 * 2**30) + seed,
            },
        },
    )


def write_inference_env(root: Path, variant: str, run: str, split: str, count: int) -> None:
    if run.startswith("q-"):
        name = ("ft" if "-ft-" in run else "base") + ("-q4_k_m.gguf" if "-q4" in run else "-f16.gguf")
        seconds = {"a": 90.0, "b": 120.0}[variant] * (2 if "f16" in run else 1)
        write_json(
            root / "results" / run / "env.json",
            {"gguf": name, "gguf_sha256": gguf_files(variant)[name]["sha256"], "threads": 4, "cpu": "Example CPU", "llama_cpp": {"build": "b0000"}, "inference": {"split": split, "count": count, "seconds": seconds}},
        )
        return
    shutil.copyfile(REPO / "configs" / "lora-0.5b.yaml", root / "results" / run / "config.yaml")
    write_json(
        root / "results" / run / "env.json",
        {"gpu": "Example GPU", "seed": None, "inference": {"split": split, "adapter": adapter_of(run), "constrained": run != "e1-a", "count": count, "seconds": 10.0}},
    )


def make_root(root: Path, variant: str) -> Path:
    datasets = root / "datasets"
    for split in SPLITS:
        write_split(records(split, variant), datasets / f"{split}.jsonl")
    for split in ("test", "test_followup"):
        digest = hashlib.sha256((datasets / f"{split}.jsonl").read_bytes()).hexdigest()
        (datasets / f"{split}.sha256").write_text(f"{digest}  {split}.jsonl\n", encoding="utf-8", newline="\n")
    configs = root / "configs"
    shutil.copytree(REPO / "configs" / "dashboard", configs / "dashboard")
    write_showcase(configs, variant)
    (configs / "experiments").mkdir(parents=True)
    for path in (REPO / "configs" / "experiments").glob("*.yaml"):
        text = path.read_text(encoding="utf-8").replace("resamples: 1000", "resamples: 100")
        (configs / "experiments" / path.name).write_text(text, encoding="utf-8", newline="\n")
    results = root / "results"
    for run, seed in TRAINING.items():
        (results / run).mkdir(parents=True)
        write_training(root, variant, run, seed)
    names = [path.stem for path in (configs / "experiments").glob("*.yaml")]
    experiments = {name: load_config(configs / "experiments" / f"{name}.yaml", ExperimentConfig) for name in names}
    done = set()
    for experiment in experiments.values():
        rows = records(experiment.split)
        for cell in experiment.cells.values():
            for run in cell.runs:
                if run in done:
                    continue
                done.add(run)
                run_dir = results / run
                run_dir.mkdir(parents=True, exist_ok=True)
                texts = outputs(variant, run, experiment.split, rows)
                write_predictions([Prediction(id=r.id, output=t) for r, t in zip(rows, texts)], run_dir / "predictions.jsonl")
                write_inference_env(root, variant, run, experiment.split, len(rows))
                evaluate(run_dir, experiment.split, datasets, resamples=20)
    for name, experiment in experiments.items():
        write_json(results / name / "report.json", build_report(experiment, results, datasets))
    files = gguf_files(variant)
    write_json(results / "gguf" / "files.json", {"files": list(files.values())})
    speed = {"a": 1.0, "b": 1.4}[variant]
    write_json(
        results / "q-speed" / "speed.json",
        {
            "requests": 10,
            "threads": 2,
            "parallel": 1,
            "cpu": "Example CPU",
            "llama_cpp": "b0000",
            "models": [
                {
                    "gguf": name,
                    "gguf_sha256": files[name]["sha256"],
                    "gguf_bytes": files[name]["bytes"],
                    "requests": 10,
                    "first_latency_s": 2.0 * speed,
                    "median_latency_s": 0.5 * speed + offset,
                    "p95_latency_s": 0.9 * speed + offset,
                    "prompt_tokens_per_s": 150.0 / speed,
                    "output_tokens_per_s": 50.0 / speed + offset,
                    "peak_memory_bytes": int(550 * 2**20 * speed),
                }
                for name, offset in (("base-q4_k_m.gguf", 0.0), ("ft-q4_k_m.gguf", 0.05))
            ],
        },
    )
    write_rewrites(root, variant)
    return root


# The rewrite examples of one test item, worded three ways; the first is worded as the original, so its
# outputs are the same runs' outputs on that item. Variant b has the fine-tuned model miss the middle one.
REWRITE_ITEM = "te-0003"


def write_rewrites(root: Path, variant: str) -> None:
    original = next(record for record in records("test") if record.id == REWRITE_ITEM)
    wordings = [
        ("vague", original.prompt, original.completion),
        ("partial", "那家公司今天表現如何（示範）", call_text(ask("company"))),
        ("clear", "甲公司今天的股價是多少（示範）", call_text(market("甲公司"))),
    ]
    item = {
        "id": REWRITE_ITEM,
        "source": "fixture",
        "tag": "clarify_timing",
        "key": "說出要查哪一家公司。",
        "rewrites": [{"level": level, "prompt": prompt, "completion": completion} for level, prompt, completion in wordings],
    }
    folder = root / "datasets"
    (folder / "test_rewrites.jsonl").write_text(json.dumps(item, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    digest = hashlib.sha256((folder / "test_rewrites.jsonl").read_bytes()).hexdigest()
    (folder / "test_rewrites.sha256").write_text(f"{digest}  test_rewrites.jsonl\n", encoding="utf-8", newline="\n")
    misses = {"base": {"partial"}, "ft": {"partial"} if variant == "b" else set()}
    for side, original_run in (("base", "q-base-q4"), ("ft", "q-ft-q4")):
        lines = (root / "results" / original_run / "predictions.jsonl").read_text(encoding="utf-8").splitlines()
        stored = {row["id"]: row["output"] for row in map(json.loads, lines)}
        texts = {level: WRONG[2] if level in misses[side] else completion for level, _, completion in wordings}
        texts["vague"] = stored[REWRITE_ITEM]
        run_dir = root / "results" / f"rewrites-{side}-q4"
        rows = [Prediction(id=f"{REWRITE_ITEM}:{level}", output=text) for level, text in texts.items()]
        write_predictions(rows, run_dir / "predictions.jsonl")
        name = f"{side}-q4_k_m.gguf"
        write_json(
            run_dir / "env.json",
            {
                "environment": "Docker container, CPU only (example)",
                "image": "example/llama.cpp:server",
                "gguf": name,
                "gguf_sha256": gguf_files(variant)[name]["sha256"],
                "rewrites_sha256": digest,
                "inference": {"count": len(texts)},
            },
        )


def export(root: Path) -> dict[str, bytes]:
    return build_all(Reader(root), head=HEAD)


def main(argv: list[str] | None = None) -> None:
    """Writes <out>/a and <out>/b, the exports of the two variants."""
    import tempfile

    out = Path((argv or sys.argv[1:])[0])
    for variant in ("a", "b"):
        with tempfile.TemporaryDirectory() as tmp:
            files = export(make_root(Path(tmp), variant))
        target = out / variant
        target.parent.mkdir(parents=True, exist_ok=True)
        write(files, target)
        print(f"{variant}: {len(files)} files")


if __name__ == "__main__":
    main()

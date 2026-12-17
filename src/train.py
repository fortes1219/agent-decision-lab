"""Train one LoRA adapter on the train split, selecting the checkpoint by validation loss.

    uv run python -m src.train --config configs/lora-0.5b.yaml --seed 17 --run-id train-s17
    uv run python -m src.train --config configs/lora-0.5b.yaml --override configs/smoke.yaml --seed 17 --run-id smoke

Writes results/<run_id>/: config.yaml, env.json, loss.csv, checkpoints/, and adapter/ (the checkpoint
with the lowest validation loss). Running the same command again resumes from the last checkpoint, or
does nothing when the run has finished; delete results/<run_id>/ to train it again.
GPU packages are imported inside functions, so this module imports without torch.

Three optional environment variables share the GPU with a desktop; none changes any result:
GPU_MEMORY_LIMIT_GB caps the memory PyTorch may allocate in this process (exceeding it is an error),
GPU_PAUSE_SECONDS sleeps after every training step and inference batch, and GPU_TOTAL_LIMIT_MIB
stops the process (exit code 75) once the whole card uses that much memory, so it can resume later.
"""

import argparse
import csv
import json
import os
import subprocess
import sys
import time
from collections import Counter
from importlib.metadata import version
from pathlib import Path

import yaml

from src.config import TrainConfig, load_train_config, max_length_for
from src.prompts import to_training_example
from src.split import read_split

RESULTS = Path("results")
PACKAGES = ("torch", "transformers", "trl", "peft", "outlines", "datasets", "accelerate")
LOSS_COLUMNS = ("step", "epoch", "loss", "eval_loss", "grad_norm", "learning_rate")


def gpu_driver() -> str:
    query = ["nvidia-smi", "--query-gpu=driver_version", "--format=csv,noheader"]
    try:
        return subprocess.run(query, capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def environment(seed: int | None) -> dict:
    import torch

    cuda = torch.cuda.is_available()
    return {
        "gpu": torch.cuda.get_device_name(0) if cuda else None,
        "driver": gpu_driver() if cuda else None,
        "cuda": torch.version.cuda,
        "packages": {name: version(name) for name in PACKAGES},
        "seed": seed,
        "gpu_memory_limit_gb": os.environ.get("GPU_MEMORY_LIMIT_GB"),
        "gpu_pause_seconds": os.environ.get("GPU_PAUSE_SECONDS"),
        "gpu_total_limit_mib": os.environ.get("GPU_TOTAL_LIMIT_MIB"),
    }


def posix(path) -> str | None:
    """Paths in public run files use forward slashes on every platform."""
    return Path(path).as_posix() if path else None


GPU_BUSY_EXIT = 75


def gpu_memory_used_mib() -> int:
    query = ["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"]
    return int(subprocess.run(query, capture_output=True, text=True, check=True).stdout.split()[0])


def gpu_pause() -> None:
    """Called after every training step and inference batch. Sleeps GPU_PAUSE_SECONDS; when the whole
    card uses GPU_TOTAL_LIMIT_MIB or more, exits with GPU_BUSY_EXIT so the memory is given back.
    Training resumes from its last checkpoint when the same command runs again."""
    time.sleep(float(os.environ.get("GPU_PAUSE_SECONDS") or 0))
    limit = os.environ.get("GPU_TOTAL_LIMIT_MIB")
    if not limit:
        return
    used = gpu_memory_used_mib()
    if used >= int(limit):
        print(f"GPU uses {used} MiB, limit {limit} MiB; stopping", flush=True)
        sys.exit(GPU_BUSY_EXIT)


def limit_gpu_memory() -> None:
    limit = os.environ.get("GPU_MEMORY_LIMIT_GB")
    if not limit:
        return
    import torch

    total = torch.cuda.get_device_properties(0).total_memory
    torch.cuda.set_per_process_memory_fraction(float(limit) * 2**30 / total)


def finished(run_dir: Path, stage: str) -> bool:
    """env.json gets its stage summary ("training" or "inference") only after every output is written."""
    env = run_dir / "env.json"
    return env.exists() and stage in json.loads(env.read_text(encoding="utf-8"))


def trim_loss_log(path: Path, last_step: int) -> None:
    """Before resuming from checkpoint-<last_step>, drop rows logged after it; they are logged again."""
    if not path.exists():
        return
    with path.open(encoding="utf-8", newline="") as handle:
        rows = [row for row in csv.DictReader(handle) if int(row["step"]) <= last_step]
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=LOSS_COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def write_run_files(run_dir: Path, config: TrainConfig, env: dict) -> None:
    run_dir.mkdir(parents=True, exist_ok=True)
    (run_dir / "config.yaml").write_text(yaml.safe_dump(config.model_dump(), sort_keys=False, allow_unicode=True), encoding="utf-8", newline="\n")
    (run_dir / "env.json").write_text(json.dumps(env, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def load_base(config: TrainConfig):
    """The pinned base model in fp16 and its tokenizer."""
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    limit_gpu_memory()
    source = {"pretrained_model_name_or_path": config.model.name, "revision": config.model.revision}
    tokenizer = AutoTokenizer.from_pretrained(**source)
    # transformers 5 replaces layers with kernels downloaded from the Hub unless told not to
    # (modeling_utils.py:4416-4424); keep the stock layers on every platform.
    model = AutoModelForCausalLM.from_pretrained(**source, dtype=torch.float16, device_map="cuda", use_kernels=False)
    return model, tokenizer


def examples(splits: list[str], limit: int | None) -> list[dict]:
    records = [record for split in splits for record in read_split(split)]
    return [to_training_example(record) for record in records[:limit]]


def token_lengths(tokenizer, rows: list[dict]) -> list[tuple[int, int]]:
    """(prompt length, prompt + completion length) per example, rendered by the chat template."""
    def length(messages, **kwargs):
        return len(tokenizer.apply_chat_template(messages, tokenize=True, return_dict=True, **kwargs)["input_ids"])

    return [
        (length(row["prompt"], add_generation_prompt=True), length(row["prompt"] + row["completion"]))
        for row in rows
    ]


def loss_logger(path: Path):
    from transformers import TrainerCallback

    class LossLogger(TrainerCallback):
        """Append every training and evaluation log to loss.csv."""

        def on_log(self, args, state, control, logs=None, **kwargs):
            row = {"step": state.global_step, "epoch": state.epoch, **(logs or {})}
            new = not path.exists()
            with path.open("a", encoding="utf-8", newline="") as handle:
                writer = csv.DictWriter(handle, fieldnames=LOSS_COLUMNS, extrasaction="ignore", lineterminator="\n")
                if new:
                    writer.writeheader()
                writer.writerow(row)

        def on_step_end(self, args, state, control, **kwargs):
            gpu_pause()

    return LossLogger()


def build_trainer(
    config: TrainConfig,
    seed: int,
    output_dir: Path,
    train_rows: list[dict],
    validation_rows: list[dict],
    max_length: int,
    callbacks: tuple = (),
):
    """The SFTTrainer used for training; tests/gpu builds the same one to check the label mask."""
    from datasets import Dataset
    from peft import LoraConfig
    from transformers import set_seed
    from trl import SFTConfig, SFTTrainer

    # LoRA weights are initialized when SFTTrainer wraps the model, before Trainer sets the seed.
    set_seed(seed)
    model, tokenizer = load_base(config)
    trainer = SFTTrainer(
        model=model,
        args=SFTConfig(**config.sft_kwargs(output_dir=output_dir, max_length=max_length, seed=seed)),
        train_dataset=Dataset.from_list(train_rows),
        eval_dataset=Dataset.from_list(validation_rows),
        processing_class=tokenizer,
        peft_config=LoraConfig(**config.lora_kwargs()),
        callbacks=list(callbacks),
    )
    # fp16 mixed precision unscales gradients in float32; LoRA weights must not be fp16.
    trainable = Counter(str(p.dtype) for p in trainer.model.parameters() if p.requires_grad)
    if set(trainable) != {"torch.float32"}:
        raise RuntimeError(f"trainable parameters must all be float32, got {dict(trainable)}")
    return trainer


def train(config: TrainConfig, seed: int, run_dir: Path) -> dict:
    import torch
    from transformers import AutoTokenizer
    from transformers.trainer_utils import get_last_checkpoint

    train_rows = examples(config.data.train, config.training.train_limit)
    validation_rows = examples(config.data.validation, config.training.validation_limit)
    tokenizer = AutoTokenizer.from_pretrained(config.model.name, revision=config.model.revision)
    lengths = token_lengths(tokenizer, train_rows)
    max_length = max_length_for([full for _, full in lengths], config.training.max_length_cap)
    if max(prompt for prompt, _ in lengths) >= max_length:
        raise ValueError(f"a prompt fills max_length {max_length}; its completion would be cut entirely")
    truncated = sum(full > max_length for _, full in lengths)
    print(f"max_length {max_length}; {truncated} of {len(lengths)} train examples lose the end of their completion")

    checkpoints = run_dir / "checkpoints"
    last = get_last_checkpoint(str(checkpoints)) if checkpoints.exists() else None
    trim_loss_log(run_dir / "loss.csv", int(Path(last).name.split("-")[-1]) if last else 0)
    trainer = build_trainer(
        config, seed, checkpoints, train_rows, validation_rows, max_length, (loss_logger(run_dir / "loss.csv"),)
    )
    torch.cuda.reset_peak_memory_stats()
    trainer.train(resume_from_checkpoint=last)
    # load_best_model_at_end has loaded the lowest validation loss checkpoint back into the model.
    trainer.save_model(str(run_dir / "adapter"))
    return {
        "max_length": max_length,
        "train_examples": len(train_rows),
        "validation_examples": len(validation_rows),
        "truncated_train_examples": truncated,
        "trainable_parameter_dtypes": sorted({str(p.dtype) for p in trainer.model.parameters() if p.requires_grad}),
        "resumed_from": posix(last),
        "best_checkpoint": posix(trainer.state.best_model_checkpoint),
        "best_eval_loss": trainer.state.best_metric,
        "global_step": trainer.state.global_step,
        "peak_vram_bytes": torch.cuda.max_memory_allocated(),
    }


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--override", type=Path, action="append", default=[])
    parser.add_argument("--seed", type=int, required=True)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--results", type=Path, default=RESULTS)
    args = parser.parse_args(argv)
    config = load_train_config(args.config, *args.override)
    run_dir = args.results / args.run_id
    if finished(run_dir, "training"):
        print(f"{run_dir.name} has finished; delete {run_dir} to train it again")
        return
    write_run_files(run_dir, config, environment(args.seed))
    summary = train(config, args.seed, run_dir)
    write_run_files(run_dir, config, environment(args.seed) | {"training": summary})
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()

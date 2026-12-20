"""Generate one raw output per record of a split, with constrained decoding on or off.

    uv run python -m src.infer --config configs/lora-0.5b.yaml --split test --run-id e1-a
    uv run python -m src.infer --config configs/lora-0.5b.yaml --split test --run-id e1-d-s17 \\
        --adapter results/train-s17/adapter --constrained

Both settings go through the same Outlines generator and the same greedy GenerationConfig; constrained
decoding only adds the JSON Schema logits processor. Writes results/<run_id>/: config.yaml, env.json,
predictions.jsonl; a finished run is skipped. The split is read through src.split, so test is read
only after its hash matches.
"""

import argparse
import json
import time
from pathlib import Path

from src.config import TrainConfig, load_train_config
from src.evaluate import PREDICTIONS, Prediction, write_predictions
from src.prompts import prompt_messages
from src.schemas import decision_json_schema
from src.split import SPLIT_FILES, read_split
from src.train import RESULTS, environment, finished, gpu_pause, load_base, posix, write_run_files


def greedy_model(config: TrainConfig, adapter: Path | None):
    """The base model, optionally with a LoRA adapter, decoding greedily.

    The model's own generation_config.json samples (temperature, top_p, top_k) and sets
    repetition_penalty 1.1. generate() fills every unset field from model.generation_config, so it is
    replaced, not overridden per call.
    """
    from peft import PeftModel
    from transformers import GenerationConfig

    model, tokenizer = load_base(config)
    shipped = model.generation_config
    model.generation_config = GenerationConfig(
        **config.generation_kwargs(),
        bos_token_id=shipped.bos_token_id,
        eos_token_id=shipped.eos_token_id,
        pad_token_id=shipped.pad_token_id,
    )
    if adapter is not None:
        model = PeftModel.from_pretrained(model, str(adapter))
    model.eval()
    return model, tokenizer


def generator(model, tokenizer, constrained: bool):
    import outlines
    from outlines.types import JsonSchema

    output_type = JsonSchema(decision_json_schema()) if constrained else None
    return outlines.Generator(outlines.from_transformers(model, tokenizer), output_type)


def chat(prompt: str):
    from outlines.inputs import Chat

    return Chat(prompt_messages(prompt))


def generate(run, prompts: list[str], batch_size: int) -> list[str]:
    outputs = []
    for start in range(0, len(prompts), batch_size):
        began = time.perf_counter()
        outputs += run.batch([chat(prompt) for prompt in prompts[start : start + batch_size]])
        print(f"batch {start // batch_size + 1}: {time.perf_counter() - began:.1f}s", flush=True)
        gpu_pause()
    return outputs


def infer(config: TrainConfig, split: str, adapter: Path | None, constrained: bool) -> tuple[list[Prediction], dict]:
    import torch

    records = read_split(split)
    model, tokenizer = greedy_model(config, adapter)
    run = generator(model, tokenizer, constrained)
    torch.cuda.reset_peak_memory_stats()
    started = time.perf_counter()
    outputs = generate(run, [record.prompt for record in records], config.inference.batch_size)
    summary = {
        "split": split,
        "adapter": posix(adapter),
        "constrained": constrained,
        "count": len(records),
        "seconds": round(time.perf_counter() - started, 1),
        "peak_vram_bytes": torch.cuda.max_memory_allocated(),
        "generation_config": model.generation_config.to_diff_dict(),
    }
    return [Prediction(id=r.id, output=o) for r, o in zip(records, outputs, strict=True)], summary


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--override", type=Path, action="append", default=[])
    parser.add_argument("--split", choices=SPLIT_FILES, required=True)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--adapter", type=Path)
    parser.add_argument("--constrained", action="store_true")
    parser.add_argument("--results", type=Path, default=RESULTS)
    args = parser.parse_args(argv)
    config = load_train_config(args.config, *args.override)
    run_dir = args.results / args.run_id
    if finished(run_dir, "inference"):
        print(f"{run_dir.name} has finished; delete {run_dir} to run it again")
        return
    predictions, summary = infer(config, args.split, args.adapter, args.constrained)
    write_predictions(predictions, run_dir / PREDICTIONS)
    write_run_files(run_dir, config, environment(None) | {"inference": summary})
    print(json.dumps({k: v for k, v in summary.items() if k != "generation_config"}, indent=2))


if __name__ == "__main__":
    main()

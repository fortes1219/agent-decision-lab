"""Build the CPU models: the base model and base + LoRA adapter, each as F16 and Q4_K_M GGUF.

Run from the repository root: uv run --no-sync python -m scripts.to_gguf

Each model is loaded on the CPU in float32; the adapter is merged with peft's merge_and_unload. The
float32 checkpoint goes to models/hf-<name>/, llama.cpp's convert_hf_to_gguf.py turns it into
models/<name>-f16.gguf, and llama-quantize makes models/<name>-q4_k_m.gguf from that F16 file.
Writes models/SHA256SUMS and prints it. Needs tools/ (see src/infer_llama.py); no GPU is used.

Also writes results/gguf/files.json (name, bytes, SHA-256 of each GGUF), so the file sizes are kept
with the results; models/ is not in git. --record writes only that file, from the GGUF files already
in models/, after checking them against models/SHA256SUMS.
"""

import argparse
import json
import os
import subprocess
from pathlib import Path

from src.config import load_train_config
from src.infer_llama import LLAMA_SOURCE, MODELS, executable, sha256_file

CONFIG = Path("configs/lora-0.5b.yaml")
ADAPTERS = {"base": None, "ft": Path("results/train-fu-s17/adapter")}
FILES_RECORD = Path("results/gguf/files.json")


def export_hf(adapter: Path | None, out: Path) -> None:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    model_settings = load_train_config(CONFIG).model
    source = {"pretrained_model_name_or_path": model_settings.name, "revision": model_settings.revision}
    model = AutoModelForCausalLM.from_pretrained(**source, dtype=torch.float32, device_map="cpu", use_kernels=False)
    if adapter is not None:
        from peft import PeftModel

        model = PeftModel.from_pretrained(model, str(adapter)).merge_and_unload()
    model.save_pretrained(out, safe_serialization=True)
    AutoTokenizer.from_pretrained(**source).save_pretrained(out)


# The converter imports sentencepiece before it checks for a tokenizer.model file, so it needs the
# package even for Qwen's BPE tokenizer. It is added for this one command; pyproject.toml is unchanged.
CONVERTER_EXTRAS = ["--with", "sentencepiece==0.2.3"]


def convert(hf_dir: Path, f16: Path) -> None:
    script = LLAMA_SOURCE / "convert_hf_to_gguf.py"
    command = ["uv", "run", "--no-sync", *CONVERTER_EXTRAS, "python", str(script), str(hf_dir),
               "--outfile", str(f16), "--outtype", "f16"]
    subprocess.run(command, check=True, env=os.environ | {"CUDA_VISIBLE_DEVICES": "-1"})


def quantize(f16: Path, q4: Path) -> None:
    subprocess.run([str(executable("llama-quantize")), str(f16), str(q4), "Q4_K_M"], check=True)


def gguf_paths(name: str) -> tuple[Path, Path]:
    return MODELS / f"{name}-f16.gguf", MODELS / f"{name}-q4_k_m.gguf"


def record(paths: list[Path], sums: dict[str, str]) -> None:
    """Writes results/gguf/files.json; every file must match the SHA-256 in sums."""
    files = [{"name": path.name, "bytes": path.stat().st_size, "sha256": sha256_file(path)} for path in paths]
    wrong = [entry["name"] for entry in files if sums.get(entry["name"]) != entry["sha256"]]
    if wrong:
        raise SystemExit(f"not the files in {MODELS / 'SHA256SUMS'}: {', '.join(wrong)}")
    FILES_RECORD.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps({"files": files}, ensure_ascii=False, indent=2) + "\n"
    FILES_RECORD.write_text(text, encoding="utf-8", newline="\n")


def read_sums() -> dict[str, str]:
    lines = (MODELS / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
    return {name: digest for digest, name in (line.split() for line in lines if line.strip())}


def build() -> list[Path]:
    MODELS.mkdir(exist_ok=True)
    built = []
    for name, adapter in ADAPTERS.items():
        hf_dir = MODELS / f"hf-{name}"
        f16, q4 = gguf_paths(name)
        export_hf(adapter, hf_dir)
        convert(hf_dir, f16)
        quantize(f16, q4)
        built += [f16, q4]
    sums = "".join(f"{sha256_file(path)}  {path.name}\n" for path in built)
    (MODELS / "SHA256SUMS").write_text(sums, encoding="utf-8", newline="\n")
    print(sums, end="")
    return built


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--record", action="store_true", help="only write results/gguf/files.json")
    args = parser.parse_args(argv)
    paths = [path for name in ADAPTERS for path in gguf_paths(name)] if args.record else build()
    record(paths, read_sums())


if __name__ == "__main__":
    main()

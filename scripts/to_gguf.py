"""Build the CPU models: the base model and base + LoRA adapter, each as F16 and Q4_K_M GGUF.

Run from the repository root: uv run --no-sync python -m scripts.to_gguf

Each model is loaded on the CPU in float32; the adapter is merged with peft's merge_and_unload. The
float32 checkpoint goes to models/hf-<name>/, llama.cpp's convert_hf_to_gguf.py turns it into
models/<name>-f16.gguf, and llama-quantize makes models/<name>-q4_k_m.gguf from that F16 file.
Writes models/SHA256SUMS and prints it. Needs tools/ (see src/infer_llama.py); no GPU is used.
"""

import os
import subprocess
from pathlib import Path

from src.config import load_train_config
from src.infer_llama import LLAMA_SOURCE, MODELS, executable, sha256_file

CONFIG = Path("configs/lora-0.5b.yaml")
ADAPTERS = {"base": None, "ft": Path("results/train-fu-s17/adapter")}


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


def main() -> None:
    MODELS.mkdir(exist_ok=True)
    built = []
    for name, adapter in ADAPTERS.items():
        hf_dir, f16, q4 = MODELS / f"hf-{name}", MODELS / f"{name}-f16.gguf", MODELS / f"{name}-q4_k_m.gguf"
        export_hf(adapter, hf_dir)
        convert(hf_dir, f16)
        quantize(f16, q4)
        built += [f16, q4]
    sums = "".join(f"{sha256_file(path)}  {path.name}\n" for path in built)
    (MODELS / "SHA256SUMS").write_text(sums, encoding="utf-8", newline="\n")
    print(sums, end="")


if __name__ == "__main__":
    main()

"""Run a GGUF model with llama.cpp's llama-server on the CPU: predictions, speed, and a chat template check.

    uv run --no-sync python -m src.infer_llama predict --gguf models/ft-q4_k_m.gguf --split test --run-id q-ft-q4
    uv run --no-sync python -m src.infer_llama speed --gguf models/base-q4_k_m.gguf --gguf models/ft-q4_k_m.gguf
    uv run --no-sync python -m src.infer_llama check-template --gguf models/ft-f16.gguf

Each command starts its own llama-server bound to 127.0.0.1, in offline mode, at below-normal priority,
and stops it before returning. Requests go to /v1/chat/completions with the same system prompt as
src/infer.py, greedy sampling and the Decision JSON Schema. predict writes results/<run_id>/
predictions.jsonl and env.json in the format src.evaluate reads; a finished run is skipped.

Needs the llama.cpp release in tools/bin/ and its source in tools/llama.cpp-b13368/ (both gitignored):
https://github.com/ggml-org/llama.cpp/releases/tag/b13368, the build behind release v1.2.0.
"""

import argparse
import hashlib
import json
import os
import platform
import socket
import statistics
import subprocess
import sys
import tempfile
import time
import urllib.request
from contextlib import contextmanager
from pathlib import Path

from src.evaluate import PREDICTIONS, Prediction, write_predictions
from src.prompts import prompt_messages
from src.schemas import decision_json_schema
from src.split import SPLIT_FILES, read_split
from src.train import RESULTS, finished, posix

TOOLS = Path("tools")
LLAMA_BIN = TOOLS / "bin"
LLAMA_SOURCE = TOOLS / "llama.cpp-b13368"
LLAMA_RELEASE = {"release": "v1.2.0", "build": "b13368", "commit": "7b923e60af99239b876f33c192b736623ab573cf"}
MODELS = Path("models")
CONTEXT = 2048
PARALLEL = 1
SAMPLING = {"temperature": 0, "top_k": 1, "repeat_penalty": 1.0, "max_tokens": 64, "seed": 0}
SPEED_RESULTS = RESULTS / "q-speed"
BELOW_NORMAL_PRIORITY_CLASS = 0x4000


def executable(name: str) -> Path:
    return LLAMA_BIN / (f"{name}.exe" if os.name == "nt" else name)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def cpu_name() -> str:
    if os.name == "nt":
        import winreg

        key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0")
        return winreg.QueryValueEx(key, "ProcessorNameString")[0].strip()
    lines = Path("/proc/cpuinfo").read_text(encoding="utf-8").splitlines()
    return next((line.split(":", 1)[1].strip() for line in lines if line.startswith("model name")), platform.processor())


# Where the schema sent to llama.cpp differs from what src/schemas.py enforces. Decision still validates
# every output when it is scored, so a company string the grammar lets through can still fail.
SCHEMA_CHANGES = [
    "removed: every pattern (the company string). llama.cpp b13368 does not support \\s inside a character "
    "class and would drop the pattern with only a warning (common/json-schema-to-grammar.cpp:331-345, 530-532).",
    "not enforced: uniqueItems on clarify.missing; llama.cpp ignores it (tests/test-grammar-integration.cpp:1675).",
]


def without_patterns(node):
    if isinstance(node, dict):
        return {key: without_patterns(value) for key, value in node.items() if key != "pattern"}
    if isinstance(node, list):
        return [without_patterns(value) for value in node]
    return node


def llama_schema() -> dict:
    """The Decision JSON Schema sent to llama.cpp, changed as SCHEMA_CHANGES says."""
    return without_patterns(decision_json_schema())


def server_version() -> str:
    done = subprocess.run([str(executable("llama-server")), "--version"], capture_output=True, text=True, check=True)
    return next(line for line in (done.stdout + done.stderr).splitlines() if line.startswith("version"))


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


class Server:
    def __init__(self, process: subprocess.Popen, port: int):
        self.process = process
        self.base = f"http://127.0.0.1:{port}"

    def post(self, path: str, body: dict) -> dict:
        request = urllib.request.Request(
            self.base + path, data=json.dumps(body).encode("utf-8"), headers={"Content-Type": "application/json"}
        )
        with urllib.request.urlopen(request, timeout=600) as response:
            return json.loads(response.read())

    def ready(self) -> bool:
        try:
            with urllib.request.urlopen(self.base + "/health", timeout=5) as response:
                return response.status == 200
        except OSError:
            return False

    def peak_memory_bytes(self) -> int | None:
        """Peak working set of the server process (Windows); None elsewhere."""
        import psutil

        return getattr(psutil.Process(self.process.pid).memory_info(), "peak_wset", None)


@contextmanager
def llama_server(gguf: Path, threads: int):
    port = free_port()
    command = [
        str(executable("llama-server")), "-m", str(gguf), "--host", "127.0.0.1", "--port", str(port),
        "-t", str(threads), "-np", str(PARALLEL), "-c", str(CONTEXT), "-ngl", "0", "--jinja", "--offline",
    ]
    flags = BELOW_NORMAL_PRIORITY_CLASS if os.name == "nt" else 0
    with tempfile.TemporaryFile() as log:
        process = subprocess.Popen(
            command, stdout=log, stderr=subprocess.STDOUT, creationflags=flags,
            env=os.environ | {"CUDA_VISIBLE_DEVICES": "-1"},
        )
        server = Server(process, port)
        try:
            deadline = time.monotonic() + 300
            while not server.ready():
                if process.poll() is not None or time.monotonic() > deadline:
                    log.seek(0)
                    raise RuntimeError("llama-server did not start:\n" + log.read().decode("utf-8", "replace")[-2000:])
                time.sleep(0.5)
            yield server
        finally:
            process.terminate()
            try:
                process.wait(timeout=30)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


def decide(server: Server, prompt: str, schema: dict, cache_prompt: bool = True) -> tuple[str, float, dict]:
    """(raw output, wall-clock seconds, llama.cpp timings) for one prompt."""
    body = {
        "messages": prompt_messages(prompt),
        **SAMPLING,
        "response_format": {"type": "json_schema", "json_schema": {"name": "decision", "schema": schema}},
        "cache_prompt": cache_prompt,
    }
    began = time.perf_counter()
    reply = server.post("/v1/chat/completions", body)
    return reply["choices"][0]["message"]["content"], time.perf_counter() - began, reply.get("timings", {})


def settings(gguf: Path, threads: int) -> dict:
    return {
        "llama_cpp": LLAMA_RELEASE | {"version": server_version()},
        "gguf": gguf.name,
        "gguf_sha256": sha256_file(gguf),
        "threads": threads,
        "parallel": PARALLEL,
        "context": CONTEXT,
        "cpu": cpu_name(),
        "sampling": SAMPLING,
        "schema_changes": SCHEMA_CHANGES,
    }


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def predict(gguf: Path, split: str, run_dir: Path, threads: int, limit: int | None) -> dict:
    records = read_split(split)[:limit]
    schema = llama_schema()
    env = settings(gguf, threads)
    with llama_server(gguf, threads) as server:
        began = time.perf_counter()
        rows = [(record.id, *decide(server, record.prompt, schema)) for record in records]
        seconds = time.perf_counter() - began
    write_predictions([Prediction(id=row_id, output=output) for row_id, output, _, _ in rows], run_dir / PREDICTIONS)
    summary = {"split": split, "count": len(rows), "seconds": round(seconds, 1)}
    write_json(run_dir / "env.json", env | {"inference": summary})
    return summary


def percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, round(fraction * (len(ordered) - 1)))]


def speed_of(gguf: Path, threads: int, count: int) -> dict:
    """Per-request wall-clock latency over the first `count` validation prompts, in order, one at a time.
    The first request runs on a fresh server, so nothing is cached yet."""
    prompts = [record.prompt for record in read_split("validation")[:count]]
    schema = llama_schema()
    with llama_server(gguf, threads) as server:
        runs = [decide(server, prompt, schema) for prompt in prompts]
        peak = server.peak_memory_bytes()
    latencies = [seconds for _, seconds, _ in runs]
    timings = [timing for _, _, timing in runs]
    total = {key: sum(t[key] for t in timings) for key in ("prompt_n", "prompt_ms", "predicted_n", "predicted_ms")}
    return {
        "gguf": gguf.name,
        "gguf_bytes": gguf.stat().st_size,
        "requests": len(runs),
        "first_latency_s": round(latencies[0], 3),
        "median_latency_s": round(statistics.median(latencies), 3),
        "p95_latency_s": round(percentile(latencies, 0.95), 3),
        "prompt_tokens_per_s": round(1000 * total["prompt_n"] / total["prompt_ms"], 1),
        "output_tokens_per_s": round(1000 * total["predicted_n"] / total["predicted_ms"], 1),
        "prompt_tokens": total["prompt_n"],
        "output_tokens": total["predicted_n"],
        "peak_memory_bytes": peak,
    }


def speed_markdown(result: dict) -> str:
    rows = [
        f"| {r['gguf']} | {r['gguf_bytes'] / 2**20:.0f} | {r['first_latency_s']:.2f} | {r['median_latency_s']:.2f} | "
        f"{r['p95_latency_s']:.2f} | {r['prompt_tokens_per_s']:.0f} | {r['output_tokens_per_s']:.1f} | "
        f"{(r['peak_memory_bytes'] or 0) / 2**20:.0f} |"
        for r in result["models"]
    ]
    return "\n".join([
        f"## CPU speed ({result['requests']} validation prompts, {result['threads']} threads, {result['parallel']} slot)",
        "",
        f"Measured on a laptop ({result['cpu']}), not on the deployment machine. llama.cpp {result['llama_cpp']}.",
        "",
        "| Model | File MiB | First request s | Median s | p95 s | Prompt tokens/s | Output tokens/s | Peak memory MiB |",
        "|---|---|---|---|---|---|---|---|",
        *rows,
        "",
        "- Latency is the wall-clock time of one /v1/chat/completions request, sent one at a time.",
        "- The first request runs on a freshly started server; later requests reuse the cached system prompt.",
        "- Peak memory is the peak working set of the llama-server process.",
        "",
    ])


def speed(ggufs: list[Path], threads: int, count: int, out: Path) -> dict:
    result = {
        "requests": count, "threads": threads, "parallel": PARALLEL, "context": CONTEXT, "cpu": cpu_name(),
        "llama_cpp": LLAMA_RELEASE["build"], "sampling": SAMPLING,
        "models": [speed_of(gguf, threads, count) | {"gguf_sha256": sha256_file(gguf)} for gguf in ggufs],
    }
    write_json(out / "speed.json", result)
    (out / "speed.md").write_text(speed_markdown(result), encoding="utf-8", newline="\n")
    return result


def check_template(gguf: Path, model_dir: Path, count: int) -> dict:
    """llama-server's chat template must give the same tokens as the Hugging Face tokenizer.

    Compares, for the first `count` validation prompts: the templated text from /apply-template, its
    tokens from /tokenize, and the prompt token count llama.cpp reports for an uncached request."""
    from transformers import AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(model_dir)
    prompts = [record.prompt for record in read_split("validation")[:count]]
    schema = llama_schema()
    checks = {"text": 0, "tokens": 0, "prompt_n": 0}
    with llama_server(gguf, threads=4) as server:
        for prompt in prompts:
            messages = prompt_messages(prompt)
            hf_text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            hf_tokens = tokenizer(hf_text, add_special_tokens=False)["input_ids"]
            text = server.post("/apply-template", {"messages": messages})["prompt"]
            tokens = server.post("/tokenize", {"content": text, "add_special": False, "parse_special": True})["tokens"]
            _, _, timings = decide(server, prompt, schema, cache_prompt=False)
            checks["text"] += text == hf_text
            checks["tokens"] += tokens == hf_tokens
            checks["prompt_n"] += timings.get("prompt_n") == len(hf_tokens)
    return {"gguf": gguf.name, "prompts": len(prompts), "matches": checks, "pass": all(v == len(prompts) for v in checks.values())}


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)
    run = commands.add_parser("predict")
    run.add_argument("--gguf", type=Path, required=True)
    run.add_argument("--split", choices=SPLIT_FILES, required=True)
    run.add_argument("--run-id", required=True)
    run.add_argument("--threads", type=int, default=4)
    run.add_argument("--limit", type=int)
    run.add_argument("--results", type=Path, default=RESULTS)
    fast = commands.add_parser("speed")
    fast.add_argument("--gguf", type=Path, action="append", required=True)
    fast.add_argument("--threads", type=int, default=2)
    fast.add_argument("--count", type=int, default=50)
    fast.add_argument("--out", type=Path, default=SPEED_RESULTS)
    template = commands.add_parser("check-template")
    template.add_argument("--gguf", type=Path, required=True)
    template.add_argument("--hf", type=Path, required=True, help="the Hugging Face checkpoint the GGUF came from")
    template.add_argument("--count", type=int, default=10)
    args = parser.parse_args(argv)
    COMMANDS[args.command](args)


def run_predict(args) -> None:
    run_dir = args.results / args.run_id
    if finished(run_dir, "inference"):
        print(f"{run_dir.name} has finished; delete {posix(run_dir)} to run it again")
        return
    print(json.dumps(predict(args.gguf, args.split, run_dir, args.threads, args.limit)))


def run_speed(args) -> None:
    print(speed_markdown(speed(args.gguf, args.threads, args.count, args.out)))


def run_check_template(args) -> None:
    result = check_template(args.gguf, args.hf, args.count)
    print(json.dumps(result))
    sys.exit(0 if result["pass"] else 1)


COMMANDS = {"predict": run_predict, "speed": run_speed, "check-template": run_check_template}

if __name__ == "__main__":
    main()

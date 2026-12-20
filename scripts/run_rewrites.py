"""Run the rewrite examples through the two Q4_K_M models in the deployment's llama.cpp container.

    uv run --no-sync python scripts/run_rewrites.py

The rewrite file is read only after its SHA-256 matches its frozen .sha256 file. Each model runs in the
same image, command and CPU limit as deploy/docker-compose.yml, with a port published on 127.0.0.1 for
this script only; requests use src/infer_llama.py's system prompt, greedy sampling and schema. Writes
results/rewrites-<model>/predictions.jsonl (id "<item>:<level>") and env.json; a finished run is skipped.
Scoring happens in the export, like every other run.
"""

import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.evaluate import PREDICTIONS, Prediction, write_predictions  # noqa: E402
from src.infer_llama import SAMPLING, SCHEMA_CHANGES, Server, decide, llama_schema, sha256_file, write_json  # noqa: E402
from src.split import sha256_of  # noqa: E402
from src.train import finished  # noqa: E402

REWRITES = ROOT / "datasets" / "test_rewrites.jsonl"
REWRITES_HASH = ROOT / "datasets" / "test_rewrites.sha256"
MODELS = ROOT / "models"
RESULTS = ROOT / "results"
IMAGE = "ghcr.io/ggml-org/llama.cpp:server-v1.2.0@sha256:e3f7294ef852457f7eaebcd34bf021e26a5d3433d5f8f01183787debd3e109ca"
# deploy/docker-compose.yml: the llama services' command and limits.
COMMAND = ["--host", "0.0.0.0", "--port", "8080", "-c", "2048", "-np", "1", "-t", "2", "--jinja", "--offline"]
LIMITS = ["--cpus", "1", "--memory", "768m", "--read-only", "--cap-drop", "ALL", "--user", "65534:65534"]
RUNS = {"rewrites-base-q4": ("base-q4_k_m.gguf", 18091), "rewrites-ft-q4": ("ft-q4_k_m.gguf", 18092)}


def rewrites() -> list[dict]:
    expected = REWRITES_HASH.read_text(encoding="utf-8").split()[0]
    if sha256_of(REWRITES) != expected:
        sys.exit(f"{REWRITES.name} does not match {REWRITES_HASH.name}")
    return [json.loads(line) for line in REWRITES.read_text(encoding="utf-8").splitlines() if line.strip()]


def container(gguf: str, port: int) -> str:
    started = subprocess.run(
        ["docker", "run", "-d", "--rm", "-p", f"127.0.0.1:{port}:8080", "-v", f"{MODELS.as_posix()}:/models:ro",
         *LIMITS, IMAGE, "-m", f"/models/{gguf}", *COMMAND],
        capture_output=True, text=True, check=True,
    )
    return started.stdout.strip()


def wait_ready(server: Server) -> None:
    deadline = time.monotonic() + 300
    while not server.ready():
        if time.monotonic() > deadline:
            raise RuntimeError("llama-server in the container did not start")
        time.sleep(1)


def run(run_id: str, gguf: str, port: int, items: list[dict]) -> None:
    run_dir = RESULTS / run_id
    if finished(run_dir, "inference"):
        print(f"{run_id} has finished; delete {run_dir.relative_to(ROOT).as_posix()} to run it again")
        return
    name = container(gguf, port)
    try:
        server = Server(None, port)
        wait_ready(server)
        schema = llama_schema()
        rows = [
            Prediction(id=f"{item['id']}:{rewrite['level']}", output=decide(server, rewrite["prompt"], schema)[0])
            for item in items
            for rewrite in item["rewrites"]
        ]
    finally:
        subprocess.run(["docker", "stop", name], capture_output=True, check=False)
    write_predictions(rows, run_dir / PREDICTIONS)
    write_json(run_dir / "env.json", {
        "environment": "Docker container, CPU only (deploy/docker-compose.yml limits: 1 CPU, 768 MiB, 2 threads)",
        "image": IMAGE,
        "gguf": gguf,
        "gguf_sha256": sha256_file(MODELS / gguf),
        "rewrites_sha256": sha256_of(REWRITES),
        "sampling": SAMPLING,
        "schema_changes": SCHEMA_CHANGES,
        "inference": {"count": len(rows)},
    })
    print(f"{run_id}: {len(rows)} outputs")


def main() -> None:
    items = rewrites()
    for run_id, (gguf, port) in RUNS.items():
        run(run_id, gguf, port, items)


if __name__ == "__main__":
    main()

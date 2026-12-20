import json
from contextlib import contextmanager

import pytest

from src import infer_llama
from src.evaluate import read_predictions
from src.schemas import Decision, decision_json_schema

DECISION = json.dumps({"tool_calls": [{"action": "out_of_scope"}]})


def keys(node):
    if isinstance(node, dict):
        return set(node) | set().union(*(keys(value) for value in node.values()))
    if isinstance(node, list):
        return set().union(*(keys(value) for value in node)) if node else set()
    return set()


def test_llama_schema_drops_only_the_patterns():
    full, sent = decision_json_schema(), infer_llama.llama_schema()
    assert "pattern" in keys(full)
    assert "pattern" not in keys(sent)
    assert keys(full) - keys(sent) == {"pattern"}
    assert infer_llama.without_patterns(sent) == sent


def test_percentile_picks_the_nearest_rank():
    values = [float(n) for n in range(1, 21)]
    assert infer_llama.percentile(values, 0.5) == 11.0
    assert infer_llama.percentile(values, 0.95) == 19.0
    assert infer_llama.percentile([3.0], 0.95) == 3.0


class FakeServer:
    def __init__(self):
        self.bodies = []

    def post(self, path, body):
        self.bodies.append(body)
        return {"choices": [{"message": {"content": DECISION}}], "timings": {"prompt_n": 10, "predicted_n": 5}}


def test_predict_writes_what_evaluate_reads(tmp_path, monkeypatch):
    class Row:
        def __init__(self, id_):
            self.id, self.prompt = id_, "講個笑話"

    server = FakeServer()

    @contextmanager
    def fake_server(gguf, threads):
        yield server

    monkeypatch.setattr(infer_llama, "read_split", lambda split: [Row("te-0001"), Row("te-0002")])
    monkeypatch.setattr(infer_llama, "llama_server", fake_server)
    monkeypatch.setattr(infer_llama, "settings", lambda gguf, threads: {"gguf": gguf.name, "threads": threads})
    run_dir = tmp_path / "q-ft-q4"

    summary = infer_llama.predict(tmp_path / "ft-q4_k_m.gguf", "test", run_dir, threads=4, limit=None)

    assert summary["count"] == 2
    assert [p.id for p in read_predictions(run_dir / "predictions.jsonl")] == ["te-0001", "te-0002"]
    Decision.model_validate_json(read_predictions(run_dir / "predictions.jsonl")[0].output)
    env = (run_dir / "env.json").read_bytes()
    assert b"\r" not in env and str(tmp_path).encode() not in env
    assert json.loads(env)["inference"]["split"] == "test"
    body = server.bodies[0]
    assert {k: body[k] for k in infer_llama.SAMPLING} == infer_llama.SAMPLING
    assert body["response_format"]["json_schema"]["schema"] == infer_llama.llama_schema()
    assert body["messages"][0]["role"] == "system"


def test_speed_table_names_the_machine(tmp_path):
    model = {
        "gguf": "ft-q4_k_m.gguf", "gguf_bytes": 2**20 * 380, "first_latency_s": 1.2, "median_latency_s": 0.4,
        "p95_latency_s": 0.6, "prompt_tokens_per_s": 900.0, "output_tokens_per_s": 40.0, "peak_memory_bytes": 2**20 * 500,
    }
    result = {"requests": 50, "threads": 2, "parallel": 1, "cpu": "Test CPU", "llama_cpp": "b13368", "models": [model]}
    text = infer_llama.speed_markdown(result)
    assert "Test CPU" in text and "not on the deployment machine" in text
    assert "| ft-q4_k_m.gguf | 380 | 1.20 | 0.40 | 0.60 | 900 | 40.0 | 500 |" in text


@pytest.mark.skipif(
    not (infer_llama.executable("llama-server").exists() and (infer_llama.MODELS / "ft-q4_k_m.gguf").exists()),
    reason="needs tools/ and models/ (scripts/to_gguf.py)",
)
def test_server_template_matches_the_hugging_face_tokenizer():
    result = infer_llama.check_template(infer_llama.MODELS / "ft-q4_k_m.gguf", infer_llama.MODELS / "hf-ft", count=2)
    assert result["pass"], result

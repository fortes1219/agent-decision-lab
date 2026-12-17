import csv
import json

import pytest

from src import train
from src.train import LOSS_COLUMNS, finished, trim_loss_log


def test_a_run_is_finished_only_after_its_stage_summary(tmp_path):
    assert not finished(tmp_path, "training")
    (tmp_path / "env.json").write_text(json.dumps({"seed": 17}), encoding="utf-8")
    assert not finished(tmp_path, "training")
    (tmp_path / "env.json").write_text(json.dumps({"seed": 17, "training": {}}), encoding="utf-8")
    assert finished(tmp_path, "training")
    assert not finished(tmp_path, "inference")


def write_log(path, steps):
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=LOSS_COLUMNS)
        writer.writeheader()
        writer.writerows({"step": step, "loss": 1.0 / step} for step in steps)


def steps(path):
    with path.open(encoding="utf-8", newline="") as handle:
        return [int(row["step"]) for row in csv.DictReader(handle)]


def test_resume_drops_rows_logged_after_the_checkpoint(tmp_path):
    log = tmp_path / "loss.csv"
    write_log(log, [5, 10, 15, 20, 20, 25, 30])
    trim_loss_log(log, 20)
    assert steps(log) == [5, 10, 15, 20, 20]
    trim_loss_log(log, 20)
    assert steps(log) == [5, 10, 15, 20, 20]
    trim_loss_log(log, 0)
    assert steps(log) == []


def test_trim_without_a_log_does_nothing(tmp_path):
    trim_loss_log(tmp_path / "loss.csv", 20)
    assert not (tmp_path / "loss.csv").exists()


def test_gpu_pause_stops_the_process_once_the_card_is_full(monkeypatch):
    monkeypatch.setenv("GPU_PAUSE_SECONDS", "0")
    monkeypatch.setenv("GPU_TOTAL_LIMIT_MIB", "4700")
    monkeypatch.setattr(train, "gpu_memory_used_mib", lambda: 4699)
    train.gpu_pause()
    monkeypatch.setattr(train, "gpu_memory_used_mib", lambda: 4700)
    with pytest.raises(SystemExit) as stopped:
        train.gpu_pause()
    assert stopped.value.code == train.GPU_BUSY_EXIT


def test_gpu_pause_without_a_limit_never_queries_the_card(monkeypatch):
    monkeypatch.setenv("GPU_PAUSE_SECONDS", "0")
    monkeypatch.delenv("GPU_TOTAL_LIMIT_MIB", raising=False)
    monkeypatch.setattr(train, "gpu_memory_used_mib", lambda: 1 / 0)
    train.gpu_pause()


def test_examples_concatenate_splits_before_the_limit(monkeypatch):
    monkeypatch.setattr(train, "read_split", lambda name: [name + "-1", name + "-2"])
    monkeypatch.setattr(train, "to_training_example", lambda record: record)
    assert train.examples(["train", "train_followup"], None) == ["train-1", "train-2", "train_followup-1", "train_followup-2"]
    assert train.examples(["train", "train_followup"], 3) == ["train-1", "train-2", "train_followup-1"]


def test_run_files_use_lf_on_every_platform(tmp_path):
    from src.config import load_train_config

    log = tmp_path / "loss.csv"
    write_log(log, [5, 10])
    trim_loss_log(log, 10)
    train.write_run_files(tmp_path, load_train_config(train.Path("configs/lora-0.5b.yaml")), {"seed": 17})
    for name in ("loss.csv", "config.yaml", "env.json"):
        assert b"\r" not in (tmp_path / name).read_bytes(), name

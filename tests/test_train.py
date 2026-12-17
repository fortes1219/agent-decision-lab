import csv
import json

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

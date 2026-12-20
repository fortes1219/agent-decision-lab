import json
import shutil
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from src.dashboard import contract as K
from src.dashboard import export as E
from src.dashboard.build import check_cases, verdict
from src.dashboard.findings import FindingConfig, check_direction
from src.dashboard.sources import SourceError, git_head
from tests.dashboard.fixture import HEAD, export, make_root


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    root = make_root(tmp_path_factory.mktemp("a"), "a")
    return root, export(root)


def doc(files: dict[str, bytes], name: str) -> dict:
    return json.loads(files[name])


@pytest.fixture
def root(tmp_path, built):
    """A writable copy of the built tree, for tests that break a source file."""
    copy = tmp_path / "root"
    shutil.copytree(built[0], copy)
    return copy


def test_same_inputs_give_the_same_bytes(built):
    root, files = built
    assert export(root) == files


def test_outputs_hold_no_absolute_path(built):
    root, files = built
    marks = [str(root), root.as_posix(), str(Path.home())]
    assert not [name for name, data in files.items() if any(m.encode() in data for m in marks)]


def test_every_document_matches_the_contract(built):
    _, files = built
    models = {
        "manifest.json": K.Manifest,
        "findings.json": K.Findings,
        "experiments.json": K.Experiments,
        "format_errors.json": K.FormatErrorsFile,
        "confusion.json": K.Confusion,
        "training.json": K.Training,
        "resources.json": K.Resources,
        "cases/index.json": K.CaseIndex,
        "runs.json": K.Runs,
        "training-examples.json": K.TrainingExamples,
        "guide.json": K.Guide,
    }
    for name, model in models.items():
        model.model_validate_json(files[name])
    details = [name for name in files if name.startswith("cases/") and name != "cases/index.json"]
    assert details
    for name in details:
        K.CaseDetail.model_validate_json(files[name])


def test_manifest_lists_every_output_with_its_hash(built):
    _, files = built
    manifest = doc(files, "manifest.json")
    import hashlib

    listed = {entry["path"]: entry["sha256"] for entry in manifest["outputs"]}
    assert set(listed) == set(files) - {"manifest.json"}
    assert all(hashlib.sha256(files[name]).hexdigest() == sha for name, sha in listed.items())
    assert {entry["path"] for entry in manifest["sources"]} >= {"datasets/test.jsonl", "results/e1/report.json"}


def test_observed_diff_is_the_difference_of_cell_means(built):
    _, files = built
    data = doc(files, "experiments.json")
    e1 = next(e for e in data["experiments"] if e["id"] == "e1")
    cells = {c["id"]: c for c in e1["cells"]}
    row = next(c for c in data["comparisons"] if c["id"] == "e1-B..e1-D")
    exact = next(m for m in row["metrics"] if m["metric"] == "tool_call_set_exact_match")
    means = [cells[x]["metrics"]["tool_call_set_exact_match"]["mean"] for x in "BD"]
    assert exact["observed_diff"] == pytest.approx(means[1] - means[0])
    assert exact["verdict"] == "improved"


def test_findings_read_their_numbers_from_the_documents(built):
    _, files = built
    data = doc(files, "experiments.json")
    e1 = next(e for e in data["experiments"] if e["id"] == "e1")
    b = next(c for c in e1["cells"] if c["id"] == "B")["metrics"]["tool_call_set_exact_match"]["mean"]
    headline = next(f for f in doc(files, "findings.json")["findings"] if f["id"] == "headline")
    values = [s["value"] for s in headline["title"] if "ref" in s]
    assert values[0] == pytest.approx(b)


def test_status_groups_add_up_and_keys_separate_splits(built):
    _, files = built
    index = doc(files, "cases/index.json")
    keys = [item["key"] for item in index["items"]]
    assert len(keys) == len(set(keys))
    ids = [item["item_id"] for item in index["items"]]
    assert len(ids) > len(set(ids)), "the fixture reuses item ids across splits"
    data = doc(files, "experiments.json")
    for comparison in data["comparisons"]:
        for counts in comparison["counts"]:
            total = sum(counts[k] for k in ("regressed", "improved", "both_right", "both_wrong"))
            assert total == comparison["count"]


def test_invalid_output_is_a_format_error_not_a_missed_call(built):
    _, files = built
    index = doc(files, "cases/index.json")
    for item in index["items"]:
        for outcome in item["runs"].values():
            if not outcome["valid"]:
                assert outcome["tags"] == ["format"]
                assert {column for _, column in outcome["cells"]} == {"format_error"}


def test_matrix_counts_every_gold_and_extra_decision(built):
    _, files = built
    index = doc(files, "cases/index.json")
    for matrix in doc(files, "confusion.json")["matrices"]:
        run = matrix["run"]
        rows = [item["runs"][run] for item in index["items"] if run in item["runs"]]
        gold = sum(len(item["gold_actions"]) for item in index["items"] if run in item["runs"])
        extra = sum(cell["decisions"] for cell in matrix["cells"] if cell["row"] == "extra")
        assert sum(cell["decisions"] for cell in matrix["cells"]) == gold + extra
        assert sum(len(r["cells"]) for r in rows) == gold + extra


def test_matrix_writes_empty_cells_as_zero_and_leaves_out_impossible_ones(built):
    _, files = built
    for matrix in doc(files, "confusion.json")["matrices"]:
        keys = [cell["key"] for cell in matrix["cells"]]
        # 5 gold rows (4 actions + extra) x 6 columns (4 actions + missed + format_error), less the
        # 2 places an extra call cannot reach.
        assert len(keys) == len(set(keys)) == 28
        assert "extra|missed" not in keys and "extra|format_error" not in keys
        assert any(cell["decisions"] == 0 and cell["items"] == [] for cell in matrix["cells"])


def test_values_never_kept_are_marked_not_recorded(built):
    _, files = built
    assert all(r["truncated"] == {"missing": "not_recorded"} for r in doc(files, "format_errors.json")["runs"])
    tab = doc(files, "training.json")["tabs"][0]
    assert tab["runs"][0]["longest_example"] == {"missing": "not_recorded"}


@pytest.mark.parametrize(
    ("low", "high", "direction", "expected"),
    [
        (0.01, 0.2, "higher", "improved"),
        (-0.2, -0.01, "higher", "regressed"),
        (0.0, 0.2, "higher", "unconfirmed"),
        (-0.1, 0.1, "higher", "unconfirmed"),
        (-0.2, -0.01, "lower", "improved"),
        (0.01, 0.2, "lower", "regressed"),
        (None, None, "higher", "not_applicable"),
    ],
)
def test_verdict_reads_the_interval_at_full_precision(low, high, direction, expected):
    assert verdict(low, high, direction) == expected


def test_missing_prediction_stops_the_export(root):
    path = root / "results" / "e1-b" / "predictions.jsonl"
    lines = path.read_text(encoding="utf-8").splitlines()
    path.write_text("\n".join(lines[1:]) + "\n", encoding="utf-8")
    with pytest.raises(SourceError, match="e1-b"):
        export(root)


def test_repeated_prediction_stops_the_export(root):
    path = root / "results" / "e1-b" / "predictions.jsonl"
    lines = path.read_text(encoding="utf-8").splitlines()
    path.write_text("\n".join([*lines, lines[0]]) + "\n", encoding="utf-8")
    with pytest.raises(SourceError, match="repeated item id"):
        export(root)


def test_changed_test_split_stops_the_export(root):
    path = root / "datasets" / "test.jsonl"
    path.write_bytes(path.read_bytes() + b"\n")
    with pytest.raises(SourceError, match="test.jsonl"):
        export(root)


def test_metrics_that_do_not_recompute_stop_the_export(root):
    path = root / "results" / "e1-d-s17" / "metrics.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data["metrics"]["tool_call_set_exact_match"] += 0.01
    path.write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(SourceError, match="differs when recomputed"):
        export(root)


def test_missing_required_file_stops_the_export(root):
    (root / "results" / "e6a" / "report.json").unlink()
    with pytest.raises(SourceError, match="missing"):
        export(root)


def edit_findings(root: Path, old: str, new: str) -> None:
    path = root / "configs" / "dashboard" / "findings.yaml"
    text = path.read_text(encoding="utf-8")
    assert old in text
    path.write_text(text.replace(old, new, 1), encoding="utf-8")


def test_a_number_typed_into_a_finding_stops_the_export(root):
    edit_findings(root, "提高至 {d_exact}", "提高至 81.89%")
    with pytest.raises(SourceError, match="number typed"):
        export(root)


def test_a_direction_the_interval_contradicts_stops_the_export(root):
    edit_findings(root, "direction: unconfirmed", "direction: improved")
    with pytest.raises(SourceError, match="the interval says unconfirmed"):
        export(root)


def test_an_unknown_reference_stops_the_export(root):
    edit_findings(root, "{b_exact} 提高", "{nothing} 提高")
    with pytest.raises(SourceError, match="no entry under refs"):
        export(root)


def test_a_metric_the_comparison_lacks_stops_the_export():
    finding = FindingConfig.model_validate(
        {
            "id": "f",
            "kind": "finding",
            "title": "t",
            "evidence": {"section": "grid", "comparison": "c", "metric": "macro_f1"},
            "direction": "improved",
        }
    )
    with pytest.raises(SourceError, match="f cites metric macro_f1"):
        check_direction(finding, {"comparisons": [{"id": "c", "metrics": []}]})


def test_a_table_keyed_by_metric_holds_every_metric(built):
    _, files = built
    cell = doc(files, "experiments.json")["experiments"][0]["cells"][0]
    del cell["metrics"]["macro_f1"]
    with pytest.raises(ValidationError, match="no entry for macro_f1"):
        K.Cell.model_validate(cell)


@pytest.mark.parametrize(("fmt", "value"), [("percent", "Qwen"), ("text", 0.5), ("range", [1.0])])
def test_a_reference_value_fits_its_format(fmt, value):
    segment = {"ref": "experiments.json:count", "format": fmt, "value": value}
    finding = {"id": "f", "kind": "finding", "title": [segment], "body": [], "evidence": None, "direction": None}
    with pytest.raises(ValidationError):
        K.Finding.model_validate(finding)


def test_a_folder_outside_git_stops_the_export_with_a_message(tmp_path, monkeypatch):
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path.parent))
    with pytest.raises(SourceError, match="not a git checkout"):
        git_head(tmp_path)


def test_export_reads_the_datasets_under_root(built, tmp_path, monkeypatch):
    root, files = built
    monkeypatch.setattr(E, "git_head", lambda _: HEAD)
    E.main(["--root", str(root), "--out", str(tmp_path / "out")])
    assert E.on_disk(tmp_path / "out") == files


def test_export_refuses_to_replace_a_folder_that_is_not_an_export(built, tmp_path, monkeypatch):
    root, files = built
    monkeypatch.setattr(E, "git_head", lambda _: HEAD)
    other = tmp_path / "other"
    other.mkdir()
    (other / "keep.txt").write_text("keep", encoding="utf-8")
    with pytest.raises(SystemExit, match="not a previous export"):
        E.main(["--root", str(root), "--out", str(other)])
    assert E.on_disk(other) == {"keep.txt": b"keep"}
    E.main(["--root", str(root), "--out", str(tmp_path / "out")])
    E.main(["--root", str(root), "--out", str(tmp_path / "out")])
    assert E.on_disk(tmp_path / "out") == files


def fail_once(monkeypatch, failing, times=1) -> None:
    """Path.rename raises PermissionError the first `times` times failing(source, target) holds, as
    Windows does when a running dev server holds the folder."""
    rename = Path.rename
    failed = []

    def flaky(self, target):
        if len(failed) < times and failing(Path(self), Path(target)):
            failed.append(True)
            raise PermissionError(13, "Access is denied", str(target))
        return rename(self, target)

    monkeypatch.setattr(Path, "rename", flaky)


@pytest.mark.parametrize(
    "step",
    [
        pytest.param(lambda out: lambda source, target: target == out, id="moving the new data in"),
        pytest.param(lambda out: lambda source, target: source == out, id="moving the old data aside"),
    ],
)
def test_a_failed_replace_keeps_the_previous_export(built, tmp_path, monkeypatch, step):
    root, _ = built
    out = tmp_path / "public" / "data"
    monkeypatch.setattr(E, "git_head", lambda _: ("0" * 40, False))
    E.main(["--root", str(root), "--out", str(out)])
    before = E.on_disk(out)
    monkeypatch.setattr(E, "git_head", lambda _: ("1" * 40, False))
    fail_once(monkeypatch, step(out))
    with pytest.raises(SystemExit, match="previous export is unchanged"):
        E.main(["--root", str(root), "--out", str(out)])
    assert E.on_disk(out) == before
    assert [p.name for p in out.parent.iterdir()] == ["data"]



def test_when_the_old_export_cannot_be_put_back_it_is_kept_aside(built, tmp_path, monkeypatch):
    root, _ = built
    out = tmp_path / "public" / "data"
    monkeypatch.setattr(E, "git_head", lambda _: ("0" * 40, False))
    E.main(["--root", str(root), "--out", str(out)])
    before = E.on_disk(out)
    monkeypatch.setattr(E, "git_head", lambda _: ("1" * 40, False))
    fail_once(monkeypatch, lambda source, target: target == out, times=2)
    with pytest.raises(SystemExit, match="previous export is in") as stop:
        E.main(["--root", str(root), "--out", str(out)])
    kept = [p for p in out.parent.iterdir()]
    assert not out.exists() and len(kept) == 1
    assert kept[0].as_posix() in str(stop.value)
    assert E.on_disk(kept[0]) == before

def check(root: Path, out: Path) -> int:
    with pytest.raises(SystemExit) as stop:
        E.main(["--root", str(root), "--out", str(out), "--check"])
    return stop.value.code


def test_check_still_passes_after_the_export_is_committed(built, tmp_path, monkeypatch):
    root, _ = built
    out = tmp_path / "out"
    monkeypatch.setattr(E, "git_head", lambda _: ("0" * 40, True))
    E.main(["--root", str(root), "--out", str(out)])
    monkeypatch.setattr(E, "git_head", lambda _: ("1" * 40, False))
    assert check(root, out) == 0


def test_check_fails_when_a_file_differs_from_its_sources(built, tmp_path, monkeypatch):
    root, _ = built
    out = tmp_path / "out"
    monkeypatch.setattr(E, "git_head", lambda _: HEAD)
    E.main(["--root", str(root), "--out", str(out)])
    (out / "experiments.json").write_bytes(b"{}\n")
    assert check(root, out) == 1
    (out / "manifest.json").write_bytes(b"{}\n")
    assert check(root, out) == 1


def status_of(files: dict[str, bytes], comparison: str, seed: int, item_id: str) -> str:
    item = next(i for i in doc(files, "cases/index.json")["items"] if i["split"] == "test" and i["item_id"] == item_id)
    return next(c["status"] for c in item["comparisons"] if c["comparison"] == comparison and c["seed"] == seed)


def test_showcase_names_an_improved_and_a_regressed_item(built):
    _, files = built
    show = doc(files, "cases/index.json")["showcase"]
    assert (show["comparison"], show["split"]) == ("e1-B..e1-D", "test")
    assert status_of(files, show["comparison"], show["featured"]["seed"], show["featured"]["item_id"]) == "improved"
    assert status_of(files, show["comparison"], show["regressed"]["seed"], show["regressed"]["item_id"]) == "regressed"


def edit_showcase(root: Path, name: str, item: str) -> None:
    path = root / "configs" / "dashboard" / "dashboard.yaml"
    config = yaml.safe_load(path.read_text(encoding="utf-8"))
    config["showcase"][name]["item"] = item
    path.write_text(yaml.safe_dump(config, allow_unicode=True, sort_keys=False), encoding="utf-8")


def test_a_showcase_item_outside_the_comparison_stops_the_export(root):
    edit_showcase(root, "featured", "te-9999")
    with pytest.raises(SourceError, match="showcase featured te-9999 is not an item"):
        export(root)


def test_a_showcase_regressed_item_that_did_not_regress_stops_the_export(root):
    edit_showcase(root, "regressed", "te-0001")
    with pytest.raises(SourceError, match="showcase regressed te-0001 did not regress"):
        export(root)


def test_counts_are_counted_item_by_item(built):
    _, files = built
    items = doc(files, "cases/index.json")["items"]
    for experiment in doc(files, "experiments.json")["experiments"]:
        for cell in experiment["cells"]:
            for row in cell["counts"]:
                outcomes = [i["runs"][row["run"]] for i in items if row["run"] in i["runs"]]
                assert row["total"] == len(outcomes)
                assert row["exact"] == sum(o["exact"] for o in outcomes)
                assert row["valid"] == sum(o["valid"] for o in outcomes)
                assert row["valid_not_exact"] == sum(o["valid"] and not o["exact"] for o in outcomes)
                rates = {v["run"]: v["value"] for v in cell["metrics"]["tool_call_set_exact_match"]["runs"]}
                assert row["exact"] == round(rates[row["run"]] * row["total"])


def test_the_fixture_covers_the_first_screen_cases(built):
    _, files = built
    cmp = "e1-B..e1-D"
    statuses = {status_of(files, cmp, 17, f"te-{n:04d}") for n in range(1, 13)}
    assert {"improved", "regressed", "both_right", "both_wrong"} <= statuses
    runs = lambda item_id: doc(files, f"cases/test/{item_id}.json")["runs"]
    assert not runs("te-0002")["e1-b"]["json_syntax_ok"]
    assert runs("te-0002")["e1-d-s17"]["json_syntax_ok"] and not runs("te-0002")["e1-d-s17"]["schema_ok"]
    assert runs("te-0004")["e1-b"]["json_syntax_ok"] and not runs("te-0004")["e1-b"]["schema_ok"]


def test_the_two_variants_differ_in_their_counts_and_showcase(built, tmp_path):
    _, a = built
    b = export(make_root(tmp_path, "b"))
    counts = lambda files: next(c for c in doc(files, "experiments.json")["experiments"][0]["cells"] if c["id"] == "D")["counts"]
    assert counts(a) != counts(b)
    assert doc(a, "cases/index.json")["showcase"] != doc(b, "cases/index.json")["showcase"]


def test_index_and_details_must_agree(built):
    _, files = built
    index = K.CaseIndex.model_validate_json(files["cases/index.json"])
    with pytest.raises(SourceError, match="disagree"):
        check_cases(index, {}, [])


def test_the_two_fixture_variants_differ_in_their_numbers(built, tmp_path):
    _, a = built
    b = export(make_root(tmp_path, "b"))
    mean = lambda files: next(c for c in doc(files, "experiments.json")["experiments"][0]["cells"] if c["id"] == "D")["metrics"]["tool_call_set_exact_match"]["mean"]
    assert mean(a) != mean(b)


# --- training-examples.json, guide.json ------------------------------------------------------------


def train_rows(root: Path) -> list[dict]:
    lines = (root / "datasets" / "train.jsonl").read_text(encoding="utf-8").splitlines()
    return [json.loads(line) for line in lines if line.strip()]


def actions_of(row: dict) -> list[str]:
    return [call["action"] for call in json.loads(row["completion"])["tool_calls"]]


def test_training_examples_hold_every_training_item_and_count_from_them(built):
    root, files = built
    rows = train_rows(root)
    examples = doc(files, "training-examples.json")
    assert (examples["split"], examples["count"]) == ("train", len(rows))
    assert [(i["item_id"], i["prompt"]) for i in examples["items"]] == [(r["id"], r["prompt"]) for r in rows]
    assert [[c["action"] for c in i["gold"]] for i in examples["items"]] == [actions_of(r) for r in rows]
    every = [a for r in rows for a in actions_of(r)]
    assert examples["action_counts"] == {a: every.count(a) for a in examples["action_counts"]}
    assert examples["item_counts"] == {a: sum(a in actions_of(r) for r in rows) for a in examples["item_counts"]}
    assert examples["multi_action"] == sum(len(actions_of(r)) > 1 for r in rows) == 2
    assert examples["item_counts"]["market_data"] < examples["action_counts"]["market_data"]
    assert sum(examples["action_counts"].values()) == len(every) > len(rows)


def test_guide_carries_the_settings_and_the_whole_training_item(built):
    root, files = built
    guide = doc(files, "guide.json")
    row = next(r for r in train_rows(root) if r["id"] == "tr-0003")
    teaching = guide["teaching"]
    assert (teaching["example"]["item_id"], teaching["example"]["prompt"]) == (row["id"], row["prompt"])
    assert teaching["note"] == "只說那家公司，不知道是哪一家。"
    assert [(v["seed"], v["name"], v["run"]) for v in guide["versions"]] == [(17, "甲", "e1-d-s17"), (42, "乙", "e1-d-s42"), (1234, "丙", "e1-d-s1234")]
    featured = doc(files, "cases/index.json")["showcase"]["featured"]
    statuses = sorted(status_of(files, "e1-B..e1-D", featured["seed"], s["item_id"]) for s in guide["shortcuts"])
    assert statuses == ["both_right", "both_wrong", "improved", "regressed"]
    assert [e["action"] for e in guide["examples"]] == ["market_data", "retrieve", "clarify", "out_of_scope"]


def edit_config(root: Path, change) -> None:
    path = root / "configs" / "dashboard" / "dashboard.yaml"
    config = yaml.safe_load(path.read_text(encoding="utf-8"))
    change(config)
    path.write_text(yaml.safe_dump(config, allow_unicode=True, sort_keys=False), encoding="utf-8")


def set_in(*keys_and_value):
    *keys, last, value = keys_and_value

    def change(config: dict) -> None:
        target = config
        for key in keys:
            target = target[key]
        target[last] = value

    return change


GUIDE_STOPS = {
    "a teaching item outside train": (set_in("guide", "teaching", "item", "tr-9999"), "names tr-9999, not items of train"),
    "an example of another action": (set_in("guide", "examples", "market_data", "tr-0003"), "tr-0003 do not hold the action"),
    "an action without an example": (lambda c: c["guide"]["examples"].pop("retrieve"), "one training item for each of"),
    "a seed without a name": (lambda c: c["guide"]["versions"].pop(1234), "one distinct name for each seed"),
    "two versions with one name": (set_in("guide", "versions", 42, "甲"), "one distinct name for each seed"),
    "a shortcut outside the comparison": (set_in("guide", "shortcuts", 0, "item", "te-9999"), "te-9999 are not items of e1-B..e1-D"),
    "a shortcut repeated": (set_in("guide", "shortcuts", 1, "item", "te-0003"), "need each status once at seed 17"),
    "no shortcuts": (set_in("guide", "shortcuts", []), "need each status once at seed 17"),
    "another preselected version": (set_in("showcase", "featured", "seed", 1234), "need each status once at seed 1234"),
}


@pytest.mark.parametrize("case", GUIDE_STOPS)
def test_a_guide_setting_that_does_not_hold_stops_the_export_without_item_text(root, case):
    change, message = GUIDE_STOPS[case]
    edit_config(root, change)
    with pytest.raises(SourceError, match=message) as stopped:
        export(root)
    prompts = [r["prompt"] for r in train_rows(root)]
    assert not [p for p in prompts if p in str(stopped.value)]


def test_an_empty_training_split_stops_the_export(root):
    (root / "datasets" / "train.jsonl").write_text("", encoding="utf-8")
    with pytest.raises(SourceError, match="train.jsonl: no items"):
        export(root)


def test_the_two_variants_differ_in_their_training_items_and_guide(built, tmp_path):
    _, a = built
    b = export(make_root(tmp_path, "b"))
    for name in ("training-examples.json", "guide.json"):
        assert doc(a, name) != doc(b, name)
    assert doc(a, "training-examples.json")["action_counts"] != doc(b, "training-examples.json")["action_counts"]


def test_every_cell_carries_its_plain_name_from_the_config(built):
    root, files = built
    plain = yaml.safe_load((root / "configs" / "dashboard" / "dashboard.yaml").read_text(encoding="utf-8"))["plain_labels"]
    for experiment in doc(files, "experiments.json")["experiments"]:
        for cell in experiment["cells"]:
            assert cell["plain_label"] == plain[experiment["id"]][cell["id"]]


PLAIN_STOPS = {
    "a cell without a plain name": (lambda c: c["plain_labels"]["followup"].pop("old"), "plain_labels has no name for followup old"),
    "a plain name that says LoRA": (set_in("plain_labels", "followup", "new", "重訓 LoRA"), "plain_labels.followup.new"),
}


@pytest.mark.parametrize("case", PLAIN_STOPS)
def test_a_plain_name_that_is_missing_or_technical_stops_the_export(root, case):
    change, message = PLAIN_STOPS[case]
    edit_config(root, change)
    with pytest.raises(SourceError, match=message):
        export(root)

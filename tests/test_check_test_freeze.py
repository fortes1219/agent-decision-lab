import json

import pytest

from scripts.check_test_freeze import Splits, main


def price(company):
    return {"action": "market_data", "company": company, "field": "price"}


def volume(company):
    return {"action": "market_data", "company": company, "field": "volume"}


def news(company):
    return {"action": "retrieve", "doc_type": "news", "company": company}


ASK = {"action": "clarify", "missing": ["company"]}
OUT = {"action": "out_of_scope"}


def rec(id_, group_id, prompt, *calls):
    source = "fable-5.2" if id_.startswith("te-") else "opus-5.5"
    completion = json.dumps({"tool_calls": list(calls)}, ensure_ascii=False)
    return {"id": id_, "group_id": group_id, "source": source, "prompt": prompt, "completion": completion}


TRAIN = [
    rec("tr-0001", "tr-price-plain", "台積電今天的股價是多少", price("台積電")),
    rec("tr-0002", "tr-news-plain", "幫我找TSMC的最新新聞報導", news("TSMC")),
    rec("tr-0003", "tr-ask-company", "那間公司的成交量有多少", ASK),
    rec("tr-0004", "tr-off-topic", "推薦我一部好看的電影", OUT),
]
VALIDATION = [
    rec("va-0001", "va-price-plain", "鴻海現在一股多少錢", price("鴻海")),
    rec("va-0002", "va-off-topic", "幫我寫一封生日卡片", OUT),
]
TEST = [
    rec("te-0001", "te-price", "請問大立光收盤價", price("大立光")),
    rec("te-0002", "te-news", "ＴＳＭＣ有什麼消息報導嗎", news("ＴＳＭＣ")),
    rec("te-0003", "te-mixed", "台 積 電成交量多少，另外誰的財報", volume("台 積 電"), ASK),
    rec("te-0004", "te-off", "今天晚餐要吃什麼好呢", OUT),
]


def write(path, rows):
    lines = [row if isinstance(row, str) else json.dumps(row, ensure_ascii=False) for row in rows]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


@pytest.fixture
def run(tmp_path, capsys):
    def go(train=TRAIN, validation=VALIDATION, test=TEST, argv=("--min-per-action", "1")):
        paths = (tmp_path / "train.jsonl", tmp_path / "validation.jsonl", tmp_path / "test.jsonl")
        splits = Splits((paths[0],), (paths[1],), paths[2])
        for path, rows in zip(paths, (train, validation, test)):
            if rows is not None:
                write(path, rows)
        code = main(list(argv), splits)
        output = capsys.readouterr().out
        assert_no_leak(output, tmp_path, train, validation, test)
        return code, output.splitlines()

    return go


def assert_no_leak(output, tmp_path, train, validation, test):
    secrets = {str(tmp_path), tmp_path.name, "train.jsonl", "validation.jsonl", "test.jsonl", "Traceback"}
    for hide_ids, rows in ((True, train), (True, validation), (False, test)):
        for row in rows or ():
            if isinstance(row, str):
                secrets.add(row)
                continue
            secrets.add(row["prompt"])
            if hide_ids:
                secrets.update({row["id"], row["group_id"]})
            for call in json.loads(row["completion"]).get("tool_calls", []):
                if call.get("company"):
                    secrets.add(call["company"])
    leaked = sorted(secret for secret in secrets if secret in output)
    assert leaked == []


def test_every_reference_file_is_compared(tmp_path, capsys):
    paths = [tmp_path / name for name in ("train.jsonl", "train_followup.jsonl", "validation.jsonl", "test.jsonl")]
    followup = [rec("tr-0501", "tr-fu-ask", "今天晚餐要吃什麼好呢？", OUT)]
    for path, rows in zip(paths, (TRAIN, followup, VALIDATION, TEST)):
        write(path, rows)
    code = main(["--min-per-action", "1"], Splits((paths[0], paths[1]), (paths[2],), paths[3]))
    lines = capsys.readouterr().out.splitlines()
    assert code == 1
    assert any(line.startswith("te-0004 NEAR_DUP") for line in lines)
    assert "compared: 4 test x 7 reference (5 train + 2 validation)" in lines


def test_clean_data_passes(run):
    code, lines = run()
    assert code == 0
    assert lines == [
        "action single compound total",
        "market_data 1 1 2",
        "retrieve 1 0 1",
        "clarify 0 1 1",
        "out_of_scope 1 0 1",
        "company strings: 1/3 test samples have a company string unseen in train (33.3%); "
        "3 distinct company strings in test, 1 unseen",
        "compared: 4 test x 6 reference (4 train + 2 validation)",
        "RESULT PASS",
    ]


@pytest.mark.parametrize("split", ["train", "validation", "test"])
def test_empty_split_fails(run, split):
    code, lines = run(**{split: []})
    assert code == 1
    assert f"- EMPTY_SPLIT {split}" in lines


@pytest.mark.parametrize(
    ("row", "expected"),
    [
        ({**rec("te-0005", "te-bad", "請問這筆資料", OUT), "completion": "{}"}, "te-0005 SCHEMA_INVALID"),
        ({**rec("te-0005", "te-bad", "請問這筆資料", OUT), "source": "gpt-4o"}, "te-0005 SCHEMA_INVALID"),
        ("not json at all", "line:5 SCHEMA_INVALID"),
        ("[1, 2]", "line:5 SCHEMA_INVALID"),
        (rec("te-5", "te-bad", "請問這筆資料", OUT), "line:5 ID_FORMAT"),
        (rec("tr-0009", "tr-bad", "請問這筆資料", OUT), "line:5 ID_FORMAT"),
        (rec("te-0005", "price-plain", "請問這筆資料", OUT), "te-0005 ID_FORMAT"),
        (rec("te-0005", "te-near", "台積電今天的股價是多少呢", price("台積電")), "te-0005 NEAR_DUP 0.88"),
        (rec("te-0005", "te-near", "鴻海現在一股多少錢", price("鴻海")), "te-0005 NEAR_DUP 1.00"),
    ],
)
def test_reports_bad_test_record(run, row, expected):
    code, lines = run(test=[*TEST, row])
    assert code == 1
    assert expected in lines
    assert lines[-1] == "RESULT FAIL 1"


def test_short_prompts_compare_as_one_gram(run):
    train = [*TRAIN, rec("tr-0005", "tr-short", "看電影", OUT)]
    code, lines = run(train=train, test=[*TEST, rec("te-0005", "te-short", "看電影", OUT)])
    assert code == 1
    assert "te-0005 NEAR_DUP 1.00" in lines


def test_distinct_prompts_are_not_near_duplicates(run):
    code, lines = run(test=[*TEST, rec("te-0005", "te-far", "台積電的研究報告", OUT)])
    assert code == 0


def test_reports_actions_below_minimum(run):
    code, lines = run(argv=("--min-per-action", "2"))
    assert code == 1
    assert [line for line in lines if "CLASS_MIN" in line] == [
        "- CLASS_MIN retrieve 1<2",
        "- CLASS_MIN clarify 1<2",
        "- CLASS_MIN out_of_scope 1<2",
    ]
    assert "market_data 1 1 2" in lines
    assert lines[-1] == "RESULT FAIL 3"


def test_minimum_defaults_to_sixty(run):
    code, lines = run(argv=())
    assert code == 1
    assert "- CLASS_MIN market_data 2<60" in lines


def test_reports_invalid_train_and_validation_as_counts(run):
    train = [*TRAIN, "not json", rec("te-0099", "te-x", "這是放錯檔的資料", OUT)]
    validation = [*VALIDATION, rec("va-0003", "tr-x", "這是群組錯的資料", OUT)]
    code, lines = run(train=train, validation=validation)
    assert code == 1
    assert "- TRAIN_INVALID 2" in lines
    assert "- VALIDATION_INVALID 1" in lines


def test_missing_file_prints_only_error_class(run):
    code, lines = run(train=None)
    assert code == 2
    assert lines == ["ERROR FileNotFoundError"]


def test_undecodable_file_prints_only_error_class(tmp_path, run):
    (tmp_path / "test.jsonl").write_bytes("台積電".encode("big5"))
    code, lines = run(test=None)
    assert code == 2
    assert lines == ["ERROR UnicodeDecodeError"]

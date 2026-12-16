# Implementation Plan: 第一次 commit 的基礎

**Branch**: `001-first-commit-baseline` | **Date**: 2026-12-17 | **Spec**: `specs/001-first-commit-baseline/spec.md`

## Summary

用 Pydantic 定義決策 schema 與資料記錄，寫一份標註指南並以測試驗證它的例子，寫一支只輸出 id、原因代碼與數字的 test 凍結前檢查腳本，加上 `pyproject.toml`、`uv.lock` 與 `.gitignore`。

## Technical Context

- **Language/Version**: Python ≥ 3.11（本機開發用 3.13；之後 Colab 的版本也在這個範圍內）
- **Primary Dependencies**: pydantic（執行）、pytest（開發）。來源見 `research.md`。
- **Storage**: 無；資料檔是 JSONL，這個 feature 不產生任何資料檔。
- **Testing**: pytest，全部用幾筆到幾十筆的合成資料，寫在測試檔內或 pytest 的暫存資料夾。
- **Target Platform**: 本機 CPU；不需要 GPU，不下載模型權重，不安裝 torch、transformers、trl、outlines。
- **Project Type**: 單一 Python 專案，`src/` 放共用模組，`scripts/` 放命令列工具，`tests/` 放測試。`[tool.uv] package = false`，以 `pythonpath = ["."]` 讓測試匯入 `src`。

## Worst-case scale

- `src/schemas.py`：驗證一筆決策最多 8 個 tool call，常數量級。
- `tests/test_labeling.py`：只讀 `datasets/LABELING.md` 裡的 JSON 例子，幾十個以內。
- `scripts/check_test_freeze.py` 的 5-gram 近似重複比對：test 300 × (train 500 + validation 100) = 18 萬對；即使擴充到 400 × 950 也是 38 萬對。每對是兩個短句的 5-gram 集合交集，單執行緒、不並行。測試只用十幾筆合成資料。
- 其餘檢查（schema、id 與 group_id 格式、每類下限、未見公司字串）都是對 test 線性掃一次，加上集合查詢。

## Execution limits

- 每個指令設逾時（pytest 120 秒、`uv sync` / `uv lock` 300 秒）。逾時就停掉自己開的程序，記成卡點，不重跑第二次以外的嘗試。
- 不開背景服務、不做壓力測試、不平行跑多個測試程序。

## Constitution Check

- 原則 I：pydantic、pytest 都是可安裝、被其他專案依賴的套件，Packages 表在 `research.md`；兩者都不是 GPL / AGPL。
- 開發流程：任務清單在 `tasks.md`，每項寫明對產品的用處；途中想到的延伸只記進「之後再說」。

## Project Structure

```text
pyproject.toml
uv.lock
.gitignore
src/
├── __init__.py
└── schemas.py
scripts/
└── check_test_freeze.py
datasets/
└── LABELING.md
tests/
├── test_schemas.py
├── test_labeling.py
└── test_check_test_freeze.py
specs/001-first-commit-baseline/
├── spec.md
├── plan.md
├── research.md
├── tasks.md
└── quickstart.md        # 人工測試方法與實際輸出
```

## Design notes

- action 到參數 model 的對應寫成 `ACTION_MODELS` 字典；鑑別用 Pydantic 的 `Field(discriminator="action")`。
- tool call 去重以 `model_dump()` 後排序成穩定的 JSON 字串比對。
- 檢查腳本的計算放在可匯入的函式（接受路徑與下限），`main()` 只負責代入腳本內的預設路徑、印出結果與決定結束碼；測試直接呼叫函式並檢查印出的文字。
- 檢查腳本的頂層用 `try` 接住所有例外，只印出例外的類別名稱與固定的原因代碼，不印訊息內容與 traceback（例外訊息可能帶出檔名或內容）。

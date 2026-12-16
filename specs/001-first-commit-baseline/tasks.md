# Tasks: 第一次 commit 的基礎

**Input**: `specs/001-first-commit-baseline/` 的 spec.md、plan.md、research.md

每一項寫明對產品的用處、可改的檔與驗收指令。驗收通過就算完成；同一項試兩次仍未通過，記下卡點，改做不受影響的下一項。清單做完就停。

## Phase 1: 骨架

- [x] T001 [US4] 建立 `pyproject.toml`（pydantic 為依賴、pytest 為開發依賴、`[tool.uv] package = false`、pytest 的 `pythonpath`）、`src/__init__.py`，補 `.gitignore`（`.env`、`.env.*`、`.venv/`、`__pycache__/`、`.pytest_cache/`、`checkpoints/`、`outputs/`、`*.safetensors`、`*.gguf`），保留原有條目。執行 `uv lock`、`uv sync`。
  - 用處：clone 後一個指令能裝起來，版本鎖定。
  - 檔案：`pyproject.toml`、`uv.lock`、`.gitignore`、`src/__init__.py`
  - 驗收：`uv lock --check` 結束碼 0。

## Phase 2: schema

- [x] T002 [US1] 先寫 `tests/test_schemas.py`，涵蓋 spec User Story 1 的六個情境。
- [x] T003 [US1] 實作 `src/schemas.py`：四個 action model、`ACTION_MODELS`、`Decision`、`decision_json_schema()`、`Record`。
  - 用處：gold label、模型輸出、constrained decoding 共用一份定義；出 test 時也用它驗證每一筆。
  - 檔案：`src/schemas.py`、`tests/test_schemas.py`
  - 驗收：`uv run pytest tests/test_schemas.py` 結束碼 0。

## Phase 3: 標註指南

- [x] T004 [US2] 寫 `datasets/LABELING.md` 與 `tests/test_labeling.py`（抽出指南裡所有 ```json 區塊，逐一以 `Decision` 驗證）。
  - 用處：每筆 gold label 都能指回規則；出 test 時照它出題。
  - 檔案：`datasets/LABELING.md`、`tests/test_labeling.py`
  - 驗收：`uv run pytest tests/test_labeling.py` 結束碼 0，指南內容另經審核。

## Phase 4: test 凍結前檢查

- [x] T005 [US3] 先寫 `tests/test_check_test_freeze.py`（十幾筆合成資料，涵蓋 spec User Story 3 的五個情境，並斷言輸出不含任何輸入文字與 train id）。
- [x] T006 [US3] 實作 `scripts/check_test_freeze.py`。
  - 用處：test 凍結前驗證資料隔離，實驗結果才可信。
  - 檔案：`scripts/check_test_freeze.py`、`tests/test_check_test_freeze.py`
  - 驗收：`uv run pytest tests/test_check_test_freeze.py` 結束碼 0。

## Phase 5: 交付

- [x] T007 跑全部測試與 `uv lock --check`；在 scratch 的 repo 副本上 `git init` 後 `git status --porcelain --ignored`；寫 `quickstart.md`（不含本機路徑、使用者名稱或 session id；每一步：貼哪個指令、應該看到什麼、看到什麼代表有問題，附實際輸出）；備妥檔案清單與一行 commit 訊息。
  - 用處：維護者能自己查核並執行 commit。
  - 檔案：`specs/001-first-commit-baseline/quickstart.md`
  - 驗收：維護者照 quickstart 逐步核對。
- [x] T008 加入 MIT `LICENSE`。
  - 用處：程式與資料集以 MIT 授權公開。
  - 檔案：`LICENSE`
  - 驗收：quickstart 的暫存清單含 `LICENSE`。

## 之後再說

- 做 constrained decoding 時，以「台積電」實測 Outlines 如何處理 `company` 的 pattern `\S`：若當成整串比對，公司名稱會被限制成一個字。
- README 或報告說明資料隔離時，以近似重複檢查的結果當證據；group 不重疊是命名規則造成的，不當證據。
- 凍結前檢查目前不檢查 test 內的 id 重複；需要時另加原因代碼。
- README（英文與繁中）在其他工作快完成時再寫。

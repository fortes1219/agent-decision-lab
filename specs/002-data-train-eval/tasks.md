# Tasks: train / validation 資料、訓練與評測程式、含快速試跑的 Colab notebook

**Input**: `specs/002-data-train-eval/` 的 spec.md、plan.md、research.md

每一項寫明對產品的用處、可改的檔與驗收指令。驗收通過就算完成；同一項試兩次仍未通過，記下卡點，改做不受影響的下一項。清單做完就停。

## Phase 1: 依賴

- [x] T001 加入 pyyaml（預設群組）；以 `uv add --no-sync --optional train` 加入 torch、transformers、trl、peft、datasets、outlines 1.3.x、deepeval；`uv lock`。
  - 用處：Colab 照 `uv.lock` 安裝同一組版本；本機環境維持輕量。
  - 檔案：`pyproject.toml`、`uv.lock`
  - 驗收：`uv lock --check` 結束碼 0；`uv run python -c "import importlib.util as u; print(u.find_spec('torch'))"` 印出 `None`。

- [x] T001a `src/schemas.py` 的 `company` 改用 research.md 決定的整串 pattern、拿掉 `minLength`；`tests/test_schemas.py` 補引號、反斜線、換行的不合法案例與匯出 schema 不含 `minLength` 的檢查。
  - 用處：Outlines 解碼時也擋得住空白或破壞 JSON 的公司字串。
  - 驗收：`uv run pytest tests/test_schemas.py tests/test_labeling.py` 結束碼 0。

## Phase 2: 資料

- [x] T002 [US1] 先寫 `tests/test_build_dataset.py`、`tests/test_split.py`。
- [x] T003 [US1] 寫 `datasets/generation/train/templates.yaml`、`companies.yaml`，實作 `src/split.py`、`src/build_dataset.py`，產生 `datasets/train.jsonl`、`datasets/validation.jsonl`。
  - 用處：可重現的訓練資料，每筆指得回模板與標註規則。
  - 驗收：`uv run pytest tests/test_build_dataset.py tests/test_split.py` 結束碼 0；重跑 build 後兩個 JSONL 的 SHA-256 不變。

## Phase 3: 提示與評分

- [x] T004 [US4] `src/prompts.py` 與 `tests/test_prompts.py`。
- [x] T005 [US2] 先寫 `tests/test_metrics.py`（每個指標至少一個手算案例、不合法預測、bootstrap 重現性），再實作 `src/metrics.py`。
  - 驗收：`uv run pytest tests/test_prompts.py tests/test_metrics.py` 結束碼 0。

## Phase 4: 評測與報表

- [x] T006 [US3] `src/evaluate.py`、`src/report.py`、`configs/experiments/e1.yaml` 與 `tests/test_evaluate.py`、`tests/test_report.py`（假的預測結果；test 雜湊不符時中止）。
  - 驗收：`uv run pytest tests/test_evaluate.py tests/test_report.py` 結束碼 0。

## Phase 5: 訓練與推論

- [x] T007 [US4] `src/config.py`、`configs/lora-0.5b.yaml`、`configs/smoke.yaml` 與 `tests/test_config.py`（含設定轉成 SFTConfig / LoraConfig 參數的檢查）。
- [x] T008 [US4] `src/train.py`、`src/infer.py`、`src/deepeval_metrics.py`，以及 `tests/gpu/test_completion_mask.py`、`tests/gpu/test_constrained_output.py`。
  - 用處：E1 四格的訓練與推論。
  - 驗收：本機 `uv run pytest` 全部通過、GPU 測試 skipped；GPU 上的行為在 Colab 驗證。

## Phase 6: notebook 與交付

- [x] T009 [US5] `notebooks/train.ipynb`：安裝、GPU 測試、快速試跑、E1 四格、報表。
  - 驗收：JSON 格式合法；每一格只呼叫 `src/` 的指令。
- [x] T010 跑全部測試與 `uv lock --check`；寫 `specs/002-data-train-eval/quickstart.md`（本機查核步驟與 Colab 執行步驟，列出本機沒驗證過的項目）；備妥檔案清單與 commit 訊息。
  - 驗收：維護者照 quickstart 核對。

## Phase 7: 在 Windows 的 CUDA GPU 上執行

- [x] T011 在 Windows 上改用 CUDA 版 torch，並以共用桌面的顯示卡跑 E1。
  - 用處：沒有 Colab 時，也能在一張 8 GB 的筆電顯示卡上重現 E1。
  - 檔案：`pyproject.toml`（Windows 從 PyTorch 的 cu132 index 取得 torch 2.15.0，Linux 照舊從 PyPI）、`uv.lock`、`.gitignore`（排除 `results/*/adapter/` 與 `results/smoke-*/`）、`src/train.py`、`src/infer.py`、`src/report.py`（結果路徑改為相對路徑；選用的環境變數 `GPU_MEMORY_LIMIT_GB` 限制顯示記憶體，`GPU_PAUSE_SECONDS` 在每個訓練步與推論批次之後暫停）。
  - 驗收：`uv sync --extra train` 之後 `torch.cuda.is_available()` 為 True；`uv run pytest` 全部通過，沒有 skipped；快速試跑期間顯示記憶體用量（以 nvidia-smi 為準）低於 5 GB；`results/` 的 `env.json` 與 `config.yaml` 不含絕對路徑。
- [x] T012 用 DeepEval 逐筆評分 E1 的每個 run。
  - 用處：同一份預測可以接進 DeepEval 的指標介面，並且確認逐筆分數與 `metrics.json` 一致。
  - 檔案：`src/deepeval_metrics.py`（命令列入口，直接呼叫 `DecisionMetric.measure()`，不呼叫 `deepeval.evaluate()`，寫出 `results/<run_id>/deepeval.json`）、`src/evaluate.py`（`load_pairs` 供兩邊共用）、`tests/test_deepeval_metrics.py`。
  - 驗收：`uv run python -m src.deepeval_metrics --split test --run results/e1-a ...` 結束碼 0；`deepeval.json` 的 `telemetry_opt_out` 為 `YES`；逐筆計算的指標，`mean_score` 等於 `metrics.json` 的值。

## 之後再說

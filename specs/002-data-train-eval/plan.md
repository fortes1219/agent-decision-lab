# Implementation Plan: train / validation 資料、訓練與評測程式、含快速試跑的 Colab notebook

**Branch**: `dev/rc-0.1.0` | **Date**: 2026-12-17 | **Spec**: `specs/002-data-train-eval/spec.md`

## Summary

以模板加公司清單、固定 seed 展開出 train 500 / validation 100；評分指標寫成純函式並在本機以人工案例測試；訓練用 TRL SFTTrainer 加 PEFT LoRA，推論用 transformers 加 Outlines；notebook 先跑 GPU 測試與快速試跑，再跑 E1 四格與報表。GPU 部分只能在 Colab 驗證。

## Technical Context

- **Language/Version**: Python ≥ 3.11（本機 3.13；Colab 用它自帶的 Python）
- **Primary Dependencies**：預設群組 pydantic、pyyaml；optional 群組 `train`：torch、transformers、trl、peft、datasets、outlines 1.3.x、deepeval。版本與來源見 `research.md`。
- **安裝方式**：`uv add --no-sync --optional train ...` 只寫入 `pyproject.toml` 與 `uv.lock`，本機不安裝。驗收時確認本機環境找不到 torch。
- **Storage**：JSONL（資料、預測）、YAML（設定）、JSON（metrics、env）、CSV（loss）。
- **Testing**：pytest。本機測試只用合成資料與 repo 內的模板；`tests/gpu/` 以 `pytest.importorskip("torch")` 在本機跳過。
- **Target Platform**：本機 CPU 開發；訓練與推論在 Colab 免費 T4（fp16）。

## Worst-case scale

- `src/build_dataset.py`：展開約 600 筆，去重用集合，線性。
- `src/metrics.py` 的 paired bootstrap：1,000 次 × 300 筆 × 7 個指標 ≈ 210 萬次簡單運算，單執行緒。報表最多比較數組配對。
- 本機測試：每個測試幾筆到幾十筆資料；`test_build_dataset` 會實際展開一次 600 筆。
- 不在本機載入模型、不下載權重。

## Execution limits

- pytest 逾時 120 秒，`uv add` / `uv lock` 300 秒；uv 指令一律單獨執行。
- 逾時就停掉自己開的程序，記成卡點。

## Constitution Check

- 原則 I：每個新套件都在 `research.md` 的 Packages 表列出依賴與呼叫它的專案（`owner/repo@commit:path:line`）與 OSV 結果；沒有 GPL / AGPL。
- 工作範圍：只做 `tasks.md` 的項目；途中想到的延伸記進「之後再說」。

## Project Structure

```text
.gitattributes             # *.jsonl 一律 LF，test 的 SHA-256 才對得上
datasets/
├── generation/train/
│   ├── templates.yaml     # 情境模板：prompt、gold tool call、樣本數、切分
│   └── companies.yaml     # 填入 {company} 的公司字串與其他占位詞
├── train.jsonl            # 由 build_dataset 產生
└── validation.jsonl
configs/
├── lora-0.5b.yaml         # 訓練參數
├── smoke.yaml             # 快速試跑的覆寫值
└── experiments/e1.yaml    # 四格與報表要比較的配對
src/
├── build_dataset.py
├── split.py
├── prompts.py
├── config.py              # 設定檔的 Pydantic model
├── metrics.py
├── deepeval_metrics.py    # DeepEval 薄包裝（只在 GPU 環境匯入）
├── train.py
├── infer.py
├── evaluate.py
└── report.py
notebooks/
└── train.ipynb
tests/
├── test_build_dataset.py
├── test_split.py
├── test_prompts.py
├── test_config.py
├── test_metrics.py
├── test_evaluate.py
├── test_report.py
├── test_deepeval_metrics.py   # 沒有 deepeval 時跳過
└── gpu/
    ├── test_completion_mask.py
    └── test_constrained_output.py
specs/002-data-train-eval/quickstart.md
```

## Design notes

**模板**

- 一個 group 是「情境 × 模板 × 意圖」，可含數個同義的 prompt 寫法；`group_id` 是 `tr-` 或 `va-` 加 group 名稱，整個 group 只屬於一個切分，切分寫在模板裡。
- prompt 與 gold 用同一組占位符（`{company}`、`{company2}`、`{period}` 等）；展開時以 seed 抽出填入值，同一個值同時填進 prompt 與 gold，gold 不從 prompt 反推。
- 沒有占位符的 prompt 每種寫法只產生一筆；同一切分內完全相同的 prompt 只留一筆。
- id 依輸出順序編號（`tr-0001`…、`va-0001`…）。

**評分指標**（tool call 比對前，`company` 先做 NFKC 並去除空白，`missing` 視為集合）

- JSON validity：預測能解析且通過 `Decision` 驗證的比例。不合法的預測在其他指標中視為空的 tool call 清單。
- Tool call set exact match：預測與 gold 的 tool call 多重集合完全相同的樣本比例。
- 配對：每筆樣本依序配對 gold 與預測的 tool call，優先順序為同 action 且同 company、同 action、同 company，其餘依位置配對。
- Action accuracy：配對後 action 相同的對數 ÷ 各樣本 max(gold 數, 預測數) 的總和。
- Argument exact match：action 相同的配對中，參數完全相同的比例。
- Macro-F1 與各類 P / R / F1：每筆樣本以各 action 的出現次數計，TP = min(gold 次數, 預測次數)，四類各算 F1 後平均。
- Clarify recall：Σ min(gold 的 clarify 次數, 預測的 clarify 次數) ÷ Σ gold 的 clarify 次數。
- False tool call rate：gold 只有 clarify / out_of_scope 的樣本中，預測出現 market_data 或 retrieve 的比例。
- Paired bootstrap：以固定 seed 重抽樣本索引 1,000 次，兩組在同一批索引上重算指標取差，回報平均與 2.5、97.5 百分位。

**訓練與推論**

- 設定檔以 `src/config.py` 的 Pydantic model 驗證；快速試跑以 `configs/smoke.yaml` 覆寫樣本數、步數與評估間隔。
- `src/config.py` 的 `TrainConfig` 把設定轉成 `SFTConfig`、`LoraConfig` 與 `GenerationConfig` 的參數（純 dict，不匯入 GPU 套件，可在本機測試）；`src/train.py`、`src/infer.py` 只負責把這些參數交給套件。
- transformers 5 沒有 `warmup_ratio`；`warmup_steps` 給小於 1 的浮點數就是比例。
- 推論一律以新的 `GenerationConfig`（greedy、`repetition_penalty=1.0`）取代模型自帶的設定；Qwen 的 `generation_config.json` 預設會抽樣，並帶 `repetition_penalty=1.1`。
- 基礎模型以 fp16 載入，交給 `SFTTrainer` 以 `peft_config` 包成 LoRA；PEFT 預設會把 adapter 權重升成 float32，`src/train.py` 在訓練前檢查可訓練參數全是 float32，不是就中止。
- 每次評估都存 checkpoint，結束時載回 validation loss 最低的那個，再存成最終 adapter。
- 每次訓練與推論都寫 `results/<run_id>/config.yaml`、`env.json`；訓練的 loss 以 callback 寫進 `loss.csv`。
- 接續：同一個 `output_dir` 已有 checkpoint 時，以 `resume_from_checkpoint` 接續。
- `src/infer.py` 讀切分時經過 `src/split.py`；讀 test 前比對 SHA-256。

**notebook**

- 依序：clone repo 的 `dev/rc-0.1.0` 分支、安裝 `train` 群組、跑 `tests/gpu/`、快速試跑、E1 四格（C、D 各 3 個 seed）、報表。
- 每一格只呼叫 `python -m src.<module>`。checkpoint 與結果可寫到掛載的 Google Drive 以便斷線接續；不掛載時寫在 Colab 本機。

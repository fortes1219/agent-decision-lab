# Feature Specification: train / validation 資料、訓練與評測程式、含快速試跑的 Colab notebook

**Feature Branch**: `dev/rc-0.1.0`（feature 編號 002）
**Created**: 2026-12-17
**Status**: Draft

在 Colab 免費 T4 上打開 notebook 按執行，就能跑完 E1 的四格：原始模型與 LoRA 模型，各自在 constrained decoding 關與開之下推論並評分。notebook 第一段是快速試跑：用幾十筆資料、幾十步走完遮罩測試、訓練、推論、評分，幾分鐘內確認整條管線能動，再往下跑完整訓練。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 從模板產生 train 與 validation (Priority: P1)

**對產品的用處**：訓練資料可以重現、可以追溯；每筆樣本都指得回一個模板與一條標註規則，換一台機器跑同一個指令，得到逐位元組相同的檔案。

1. **Given** `datasets/generation/train/` 的模板與公司清單，**When** 執行 `uv run python -m src.build_dataset`，**Then** 產生 `datasets/train.jsonl` 500 筆、`datasets/validation.jsonl` 100 筆，每筆都通過 `Record` 驗證。
2. **Given** 同一份模板與同一個 seed，**When** 執行兩次，**Then** 兩次的輸出逐位元組相同。
3. **Given** 產生的資料，**When** 檢查，**Then** train 與 validation 的 `group_id` 不重疊；同一切分內沒有完全相同的 prompt。
4. **Given** train，**When** 依「gold 含有該 action」計數，**Then** 四類比例接近 market_data 35%、retrieve 30%、clarify 20%、out_of_scope 15%（各類與目標差距不超過 5 個百分點），且含複合意圖的樣本至少 15%。validation 的比例同樣接近。
5. **Given** 任一模板，**When** 展開，**Then** gold 的 tool call 依 `datasets/LABELING.md` 的規則決定，`company` 是填入 prompt 的同一個字串。

### User Story 2 - 評分指標 (Priority: P1)

**對產品的用處**：決策品質用確定性的規則評分，不需要 LLM judge；同樣的預測永遠得到同樣的分數。

1. **Given** 人工構造的 gold 與預測，**When** 計算，**Then** 下列每個指標都等於手算的值：JSON validity、tool call set exact match、action accuracy、macro-F1 與各類 P / R / F1、clarify recall、argument exact match、false tool call rate。
2. **Given** 一個無法解析或不通過 schema 的預測，**When** 計算，**Then** JSON validity 記 0，其他指標把它當成沒有任何 tool call。
3. **Given** 兩組在同一份資料上的逐筆結果，**When** 做 paired bootstrap（1,000 次、固定 seed），**Then** 回傳差異的平均與 95% 信賴區間，重跑結果相同。
4. **Given** 指標名稱，**When** 查 registry，**Then** 對到計算函式；未定義的名稱報錯。

### User Story 3 - 評測與報表 (Priority: P1)

**對產品的用處**：每次推論的結果落在 `results/<run_id>/`，README 的表格由腳本產生，不手抄數字。

1. **Given** 一份 `predictions.jsonl` 與 gold 切分，**When** 執行評測，**Then** 寫出 `metrics.json`，含全部指標。
2. **Given** gold 切分是 test，**When** 讀取前比對 `datasets/test.sha256`，**Then** 雜湊不符或雜湊檔不存在就中止，不讀內容。
3. **Given** 數個 run 的 `metrics.json`，**When** 執行報表，**Then** 產生 E1 四格的表格：有多個 seed 的格子列平均 ± 標準差，並列出指定配對的 paired bootstrap 差異與信賴區間。

### User Story 4 - 訓練與推論 (Priority: P1)

**對產品的用處**：用 TRL SFTTrainer 與 PEFT LoRA 訓練 Qwen2.5-0.5B-Instruct，只對 completion 計算 loss；推論可切換 constrained decoding，四格共用同一個推論後端。

1. **Given** 實驗設定檔，**When** 讀取，**Then** 驗證後得到訓練參數；未定義的欄位或不合法的值報錯。
2. **Given** 一筆資料，**When** 轉成訓練格式，**Then** prompt 是 system 加 user 訊息、completion 是 assistant 訊息（conversational prompt-completion）。
3. **Given** 訓練實際使用的 collator 處理一筆樣本，**When** 檢查 labels，**Then** prompt 部分全為 -100；把沒被遮罩的 token 解碼回來，等於 completion 文字加上結尾 token。（只在 GPU 環境執行）
4. **Given** constrained decoding 開，**When** 推論抽樣的輸入，**Then** 在 token 上限內正常結束的輸出 100% 能以 `json.loads` 解析，且 action、欄位名稱與列舉值都合法；重複 tool call 與被截斷的筆數印出來，不算失敗；至少要有一筆正常結束。正式評分不在解碼後去重，重複或截斷的輸出照樣記為不合法。（只在 GPU 環境執行）
5. **Given** 訓練中斷，**When** 以接續模式重跑同一個指令，**Then** 從最後一個 checkpoint 接續。
6. **Given** 任一次訓練或推論，**When** 結束，**Then** `results/<run_id>/` 有 `config.yaml`、`env.json`（GPU 型號、驅動、torch / transformers / trl / peft 版本、seed）；訓練另有 `loss.csv`，推論另有 `predictions.jsonl`。

### User Story 5 - Colab notebook 與快速試跑 (Priority: P1)

**對產品的用處**：沒有高階 GPU 的人，在 Colab 免費 T4 上按執行就能重現。

1. **Given** `notebooks/train.ipynb`，**When** 在 Colab 依序執行，**Then** 先安裝依賴並跑 GPU 測試（遮罩、constrained decoding），再跑快速試跑，最後跑 E1 四格與報表。
2. **Given** 快速試跑，**When** 執行，**Then** 用 validation 的少量樣本、幾十步完成訓練、推論、評分，不需要 test。
3. **Given** notebook，**When** 檢查，**Then** 每一格只呼叫 `src/` 的指令，邏輯不寫在 notebook 裡。

### Edge Cases

- test 尚未凍結時，快速試跑與報表測試只用 validation；E1 的正式評測要等 test 凍結。
- 模型輸出含 JSON 以外的文字：照樣解析失敗，記 JSON validity 0。
- 同一個預測裡有重複的 tool call：schema 不收，記為不合法。
- 公司字串比對一律先做 NFKC 並去除空白。

## Requirements *(mandatory)*

- **FR-001**: `src/build_dataset.py` 從 `datasets/generation/train/` 的模板與公司清單，以固定 seed 展開成記錄，依模板決定 `group_id`，按 group 切成 train 與 validation，`source` 為 `opus-5.5`。
- **FR-002**: 模板的 gold 寫成 tool call 清單，公司欄位以占位符表示，展開時填入同一個字串；不從 prompt 反推 gold。
- **FR-003**: `src/prompts.py` 定義完整版 system prompt，並把一筆記錄轉成 conversational prompt-completion。
- **FR-004**: `src/metrics.py` 以純函式實作第 2 個 User Story 的指標，名稱到函式用 registry dict；配對規則寫在函式說明裡。DeepEval 只做一層薄包裝，呼叫同一批純函式。
- **FR-005**: `src/split.py` 提供讀取與寫入切分的函式；讀 test 前比對 SHA-256。group 屬於哪個切分寫在模板裡。`.gitattributes` 讓 JSONL 在任何平台都以 LF 換行，clone 後的 test 雜湊才對得上。
- **FR-006**: `src/train.py`、`src/infer.py` 的 GPU 套件只在函式內載入，讓設定解析與參數組裝可以在沒有 torch 的環境測試。
- **FR-007**: 訓練用 fp16、gradient checkpointing、每 20 步評估與存檔、保留 validation loss 最低者；max sequence length 取 train token 長度的 p99，上限 512。
- **FR-008**: 推論為 greedy、`max_new_tokens=64`；constrained decoding 用 Outlines 1.3.x，以 `decision_json_schema()` 約束。
- **FR-009**: 依賴分兩層：預設只有本機需要的套件；torch、transformers、trl、peft、datasets、outlines、deepeval 放在 optional 群組 `train`，本機 `uv sync` 與 `uv run` 不會安裝它們。
- **FR-010**: GPU 測試放在 `tests/gpu/`，本機沒有 torch 時跳過；notebook 在 GPU 上執行它們。

## Success Criteria *(mandatory)*

- **SC-001**: 本機 `uv run pytest` 全部通過；GPU 測試顯示為 skipped。
- **SC-002**: `uv run python -m src.build_dataset` 重跑兩次輸出相同，且符合第 1 個 User Story 的筆數與比例。
- **SC-003**: `uv lock --check` 結束碼 0，且本機環境沒有安裝 torch。
- **SC-004**: 快速試跑與 GPU 測試只能在 Colab 驗證；交付時明列哪些項目本機沒有驗證過。

## Not done

- test 資料集與它的生成方法。
- E2～E6、1.5B QLoRA、GGUF 轉檔。
- 推論用的 Colab notebook、Hugging Face Hub 發布、線上 demo、README。

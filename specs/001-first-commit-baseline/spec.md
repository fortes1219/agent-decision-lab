# Feature Specification: 第一次 commit 的基礎（骨架、決策 schema、標註指南、test 凍結前檢查）

**Feature Branch**: `001-first-commit-baseline`
**Created**: 2026-12-17
**Status**: Draft

模型讀入一句使用者的金融查詢，輸出一個 JSON 決策物件，決定 agent 的下一步。這個 feature 建立後續所有工作共用的基礎：一份同時驗證 gold label、驗證模型輸出、產生 constrained decoding 用 JSON Schema 的 schema；一份讓每筆 gold label 有依據的標註指南；一支在 test 凍結前驗證資料隔離的檢查腳本；以及可以 clone 後重現安裝的 repo 骨架。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 用同一份 schema 驗證決策 (Priority: P1)

出題的人與評測腳本用同一份定義判斷一個決策 JSON 是否合法。

**對產品的用處**：gold label、模型輸出、constrained decoding 共用一份定義，評分才一致；出 test 的人也要用它驗證每一筆。

1. **Given** `{"tool_calls":[{"action":"market_data","company":"台積電","field":"volume"}]}`，**When** 驗證，**Then** 通過。
2. **Given** 一句話同時有可執行的 action 與 clarify（例如 `market_data` 加 `clarify`），**When** 驗證，**Then** 通過。
3. **Given** `field` 不在 `price` / `volume` / `change`、`doc_type` 不在 `financial_report` / `news` / `research`、`missing` 是空集合或含其他值、出現未定義的欄位、未定義的 action，**When** 驗證，**Then** 失敗。
4. **Given** `tool_calls` 是空陣列、超過 8 個，或有完全相同的兩個 tool call，**When** 驗證，**Then** 失敗。
5. **Given** 匯出的 JSON Schema，**When** 檢查，**Then** 以 `action` 為鑑別欄位、`tool_calls` 最多 8 個。
6. **Given** 一筆資料記錄（`id`、`group_id`、`source`、`prompt`、`completion`），**When** `completion` 不是合法的決策 JSON、`source` 不是 `opus-5.5` / `fable-5.2`、`id` 不是 `tr-` / `va-` / `te-` 加四位數字，**Then** 驗證失敗。

### User Story 2 - 標註指南 (Priority: P1)

**對產品的用處**：每筆 gold label 都能指回一條規則；出 test 的人照它出題，資訊不足與越界的界線兩邊一致。

1. **Given** `datasets/LABELING.md`，**When** 讀，**Then** 寫明四種 action 各自的判準、「資訊不足」（缺 company / time_range / metric）與「越界」的界線、`company` 照抄原文的規則、複合意圖如何拆。
2. **Given** 指南裡每個 JSON 例子，**When** 用 schema 驗證，**Then** 全部通過。

### User Story 3 - test 凍結前檢查 (Priority: P1)

**對產品的用處**：資料隔離是結果可信的前提；在 test 凍結、產生 SHA-256 之前，先驗證 test 與 train / validation 沒有重疊或近似重複，以及 test 有足夠沒在 train 出現過的公司字串。

1. **Given** test 有一筆 schema 不合法、id 或 group_id 格式不對（group_id 前綴必須是 `te-`，因此不會與 train / validation 的 group 重疊）、與某筆 train 或 validation 的字元 5-gram Jaccard ≥ 0.6，**When** 執行檢查，**Then** 輸出該筆 test 的 id（id 本身不合法時輸出行號）與原因代碼，結束碼非 0。
1a. **Given** train 或 validation 有不合法的紀錄，**When** 執行檢查，**Then** 只輸出原因代碼與筆數，結束碼非 0。
2. **Given** 某個 action 的 test 樣本數低於下限，**When** 執行，**Then** 輸出原因代碼與各 action 的單一意圖、複合意圖筆數。
3. **Given** 任何輸入，**When** 執行，**Then** 輸出「公司字串」的未見比例：含公司字串的 test 樣本中，至少一個公司字串沒在 train 出現過的比例，以及不重複的公司字串數。只比對正規化後的字串，不辨識別名（例如簡稱會被算成未見），所以這個比例可能偏高。
4. **Given** 任何輸入，包括讀檔失敗，**When** 執行，**Then** 輸出不含任何 train / validation / test 的文字內容、train / validation 的 id 或檔名細節。
5. **Given** 全部檢查通過，**When** 執行，**Then** 結束碼 0。
6. **Given** 任何輸入，**When** 執行，**Then** 輸出實際比對的 test 筆數與 train、validation 參照筆數；任何一份的有效紀錄為 0 筆，就輸出原因代碼，結束碼非 0。

### User Story 4 - clone 後可重現安裝 (Priority: P1)

**對產品的用處**：讀者 clone 後用一個指令安裝並跑測試；依賴版本鎖定，結果可重現。

1. **Given** 一份新的 clone，**When** 執行 `uv sync` 後 `uv run pytest`，**Then** 測試全部通過。
2. **Given** `.gitignore`，**When** 檢查，**Then** 內部規劃文件、`.claude/`、`CLAUDE.local.md`、`.env`、虛擬環境、快取、模型權重與訓練輸出都不會被 git 追蹤。

### Edge Cases

- 中文 prompt 短於 5 個字元時，5-gram 以整句當作一個 gram。
- 公司字串比對前先做 NFKC 正規化並去除空白。
- train 在 test 凍結後若有修改，要重跑檢查；未見公司字串比例不足時改 train，檢查腳本不輸出 test 的公司名稱。

## Requirements *(mandatory)*

- **FR-001**: `src/schemas.py` 以 Pydantic discriminated union（鑑別欄位 `action`）定義四種 action；action 到參數 model 的對應用 lookup table。所有 model 拒絕未定義欄位。
- **FR-002**: 頂層 `Decision` 為 `{"tool_calls": [...]}`，長度 1～8，不得有完全相同的 tool call。
- **FR-003**: `clarify.missing` 是 `company` / `time_range` / `metric` 的非空、不重複子集合。`retrieve.company` 可為 null；`market_data.company` 必填、非空。
- **FR-004**: 提供匯出 `Decision` JSON Schema 的函式。
- **FR-005**: `Record` model 驗證資料記錄的五個欄位，`completion` 必須能解析成合法的 `Decision`。
- **FR-006**: `datasets/LABELING.md` 的例子不取自任何資料集，並由測試驗證全部合法。
- **FR-007**: `scripts/check_test_freeze.py` 的 train / validation / test 路徑寫在腳本內的預設值，不從命令列傳入；每類下限可由命令列調整，預設 60。
- **FR-008**: 檢查腳本的錯誤處理不印出 traceback、檔案內容或 train / validation 的檔名。
- **FR-009**: `pyproject.toml` 與 `uv.lock` 鎖定依賴；這個 feature 只引入 pydantic（執行）與 pytest（開發）。

## Success Criteria *(mandatory)*

- **SC-001**: `uv run pytest` 全部通過，每個 User Story 的情境都有對應的測試。
- **SC-002**: `uv lock --check` 結束碼 0。
- **SC-003**: 在 repo 的副本上 `git status --porcelain --ignored`，確認被忽略的檔案清單符合 User Story 4 第 2 點。
- **SC-004**: 檢查腳本以合成資料執行，輸出經測試確認不含輸入文字。

## Not done

- 公司名稱到股票代號的 resolver 與公司清單。
- 資料生成、訓練、推論、評測、部署。
- 任何 train / validation / test 資料檔。

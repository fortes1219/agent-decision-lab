# Tasks: 實驗儀表板

**Input**: `specs/004-dashboard/` 的 spec.md、plan.md、research.md

每一項寫明對產品的用處、可改的檔與驗收指令，一項一次 commit。一項做完時，`dashboard/` 底下所有新增與修改的檔都屬於這一項，不留下一項做到一半的東西；做完到 commit 之間不再改 `dashboard/`。依段落順序做，前一段驗收通過才往下。清單做完就停。

## Phase 1: 資料匯出

- [x] T001 `src/metrics.py` 的 `bootstrap` 回傳有效次數 `valid_resamples`；重跑 `configs/experiments/` 五份 report。
  - 用處：區間旁能寫出有效的重抽樣次數（規格 5.3）。
  - 驗收：`uv run pytest tests/test_metrics.py tests/test_report.py` 通過；五份 `report.json` 除了新欄位之外逐欄相同（scratch 腳本比對）。
- [x] T002 `scripts/to_gguf.py` 加寫 `results/gguf/files.json`（檔名、位元組數、SHA-256），對現有四個 GGUF 執行一次，SHA-256 要與 `models/SHA256SUMS` 相同。
  - 用處：資源區的檔案大小有來源，不從本機 `models/` 讀。
- [x] T003 `src/dashboard/contract.py`、`sources.py`、`cases.py`、`findings.py`、`build.py`、`export.py`；`configs/dashboard/dashboard.yaml`、`findings.yaml`。
  - 用處：規格 5.2 的每個 JSON。
  - 另外擋下四種錯誤：`--root` 不是 git checkout、`--root` 的資料集沒有被讀到、摘要引用的比較沒有該指標、`--out` 指到不是先前匯出的資料夾。
- [x] T004 `tests/dashboard/`：合成的 results 與資料集；位元組一致、缺題、重複鍵、來源雜湊不符、分類合計、混淆矩陣配對、摘要文字含數字、摘要方向矛盾、缺值三種狀態、區間碰零、分母為零、越低越好。
  - 驗收：`uv run pytest tests/dashboard` 通過；`uv run python -m src.dashboard.export` 對真實結果結束碼 0，連跑兩次輸出位元組一致；B → D 的 `observed_diff` 為 +0.6356（四捨五入到四位）。

## Phase 2: 靜態儀表板

- [ ] T005 前端骨架與資料邊界：先刪掉舊前端的全部檔案（`dashboard/` 的 `src/`、`tests/`、`scripts/`、設定檔與 `contract.schema.json`；`public/data/` 是舊匯出程式帶著未提交變更寫的，也從工作目錄移走，T009 再重新匯出）。再建 `package.json`（`engines` 照 plan）、Vite、Vitest、TypeScript、ESLint（含 `complexity` 上限）、Prettier 設定；`src/service/`（每份 JSON 的 schema、合約、api、request、error）、`src/queries/`、`src/router/`、`src/App.vue` 的頂列與側欄；`scripts/check-hardcode.mjs`、建置時禁止載入 `tests/`。刪除匯出程式的 `schema` 子指令與 `.gitignore` 的 `dashboard/src/contract.ts`。
  - 用處：每份匯出檔讀進來先驗證，合約錯誤不會畫成數字；Pydantic 與 Zod 漂移時測試會紅。
  - 測試：兩批合成資料都通過 Zod（正式匯出檔在 T009 commit 時加進來）；多一個欄位、少一個欄位、型別不對都是合約錯誤；網路錯誤與 5xx 重試、合約錯誤不重試。
  - 驗收：`npm audit` 結果記在回報；`npm run build` 結束碼 0；`uv run pytest tests/dashboard` 通過。
- [ ] T006 研究摘要與對照實驗：`src/composables/useSelection.ts`、`src/components/SourceValue.vue`、`src/format/`；`views/overview`、`views/comparison`（2×2、差值圖、實驗對照）。
  - 用處：讀者 30 秒內看到主要比較與代價，點結論或差值會帶著條件往下找證據。
  - 測試：資料替換（兩批合成資料的摘要、四格、差值點、區間與題數逐欄相符）、缺值文字、網址還原與上一頁、不合法組合的原因與重設、區間碰零與越低越好的判讀。
  - 驗收：`npm run build` 結束碼 0。
- [ ] T007 混淆矩陣與逐題案例：`views/confusion`、`views/cases`。
  - 用處：從矩陣格或差值點一路追到單題的標準答案、原始輸出與評分依據。
  - 測試：資料替換；清單只請求一次 `cases/index.json`、篩選不請求明細、首次點一題只多一次請求；矩陣點選後篩選連動並清掉衝突的預設；三個 seed 都退化的題目；仍需追問 9 題子集的兩欄與點選後的題號。
  - 驗收：`npm run build` 結束碼 0。
- [ ] T008 其餘區塊：`views/training`、`views/resources`、`views/config`，以及 `views/playground` 的外框（執行紀錄區只有空的外框；即時判斷區只有「沒有邀請」「推論服務離線」兩種狀態）。
  - 用處：九個區塊都在，訓練、資源、設定可以追到來源 run，沒有邀請或服務離線時其他區塊照常可讀。
  - 測試：資料替換、缺值文字、對數軸遇到零或負值的提示、兩個 run 只顯示不同欄位、複製重現指令。
  - 驗收：`npm run build` 結束碼 0；把摘要分數改成固定值時 `npm run build` 失敗（scratch 腳本改一份複本驗證）。
- [ ] T009 重新匯出 `dashboard/public/data/`：匯出程式與 results 的改動都 commit 之後，在乾淨的工作目錄執行 `uv run python -m src.dashboard.export`，`tests/service/schema.spec.ts` 的漂移測試加上這個資料夾，兩者一次 commit。
  - 用處：`manifest.json` 記的是已 commit 的匯出程式，`uncommitted_changes` 為 false，「設定與重現」區寫的版本可以追查。
  - 驗收：`manifest.json` 的 `exporter_commit` 等於當下的 HEAD、`uncommitted_changes` 為 false；`--check` 結束碼 0；`npm run build` 結束碼 0。

## Phase 3: 執行紀錄

- [x] T010 `src/agent/trace.py`、`recording.py`；`graph.py` 加 `trace` 參數；`tools.py` 加模擬延遲；`deciders.py` 加 `LlamaDecider`；匯出加上 `traces/` 與規格 5.4 第 5 項的檢查（`src/dashboard/traces.py`）。
  - 驗收：`uv run pytest tests/agent tests/dashboard` 通過，含「開關紀錄時節點順序、工具呼叫與回覆一致」。
- [x] T011 `configs/traces.yaml`、`scripts/record_traces.py`；`psutil` 只在錄製時載入，基本安裝也能跑全部測試。
- [ ] T012 確認機器沒有其他吃重 CPU 的工作後，以 CPU、below-normal 優先權錄製四段；錄不到就停下回報。
- [ ] T013 重新匯出 `dashboard/public/data/`，做法與驗收同 T009；`manifest.json` 的 `traces` 列出四段。
- [ ] T014 前端執行紀錄區：`views/playground` 的播放器狀態機與事件檢視。
  - 測試：注入計時器推進播放、上一步與下一步、開啟時不自動播放、畫面上的節點、次數與耗時逐欄符合事件檔、測試替身與模擬延遲的標示。
  - 驗收：`uv run pytest tests/dashboard` 與 `npm run build` 通過。

## Phase 4: 即時判斷與 gateway

- [ ] T015 `research.md` 補 gateway 的 crate；`gateway/` 實作；`cargo test` 涵蓋邀請過期、額滿、取消、逾時、計次規則、日誌不含憑證與對話原文。
- [ ] T016 前端即時判斷區：兩側各自更新、反問補充、對話不同時停止差值、單側失敗與重試、各種不可用狀態。

## Phase 5: Docker

- [ ] T017 `deploy/Dockerfile`、`deploy/docker-compose.yml`、`deploy/DEPLOY.md`。
- [ ] T018 本機驗證（Docker Desktop 沒開就先停下回報）：映像檔 digest、兩個模型以 validation 前 10 題比對 Windows 執行檔的輸出、延遲與容器記憶體、重啟後恢復、日誌檢查、`down` 乾淨；規格第 9 節的每一項逐項核對。

## 之後再說

- 第 10 節 few-shot 對照（規格標為待決定）。

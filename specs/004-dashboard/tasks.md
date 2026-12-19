# Tasks: 實驗儀表板

**Input**: `specs/004-dashboard/` 的 spec.md、plan.md、research.md

每一項寫明對產品的用處、可改的檔與驗收指令，一項一次 commit。一項做完時，`dashboard/` 底下所有新增與修改的檔都屬於這一項，不留下一項做到一半的東西；做完到 commit 之間不再改 `dashboard/`。依段落順序做，前一段驗收通過才往下。清單做完就停。

會改畫面的項目，做完時照 `dashboard/README.md` 的指令（`npm install`、`npm run dev`）打開頁面，看過改到的區塊；回報寫出要打的指令與網址。人照 README 打不開的東西不算做完。畫面項目另附 1440 × 900、1366 × 768、390 寬的截圖（plan 的 Execution limits），並以規格第 1 節的十秒標準自查：第一次打開的人十秒內看不出這頁在測什麼、重點數字是哪一個，就不算做完。

Phase 2 先打通「首屏 → 逐題評分 → 返回」（T019–T023），再做其他區塊。T009 排在 T020 之後，只匯出一次。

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

- [x] T005 前端骨架與資料邊界：先刪掉舊前端的全部檔案（`dashboard/` 的 `src/`、`tests/`、`scripts/`、設定檔與 `contract.schema.json`；`public/data/` 是舊匯出程式帶著未提交變更寫的，也從工作目錄移走，T009 再重新匯出）。再建 `package.json`（`engines` 照 plan）、Vite、Vitest、TypeScript、ESLint（含 `complexity` 上限）、Prettier 設定；`src/service/`（每份 JSON 的 schema、合約、api、request、error）、`src/queries/`、`src/router/`、`src/App.vue` 的頂列與側欄；`scripts/check-hardcode.mjs`、建置時禁止載入 `tests/`。刪除匯出程式的 `schema` 子指令與 `.gitignore` 的 `dashboard/src/contract.ts`。
  - 用處：每份匯出檔讀進來先驗證，合約錯誤不會畫成數字；Pydantic 與 Zod 漂移時測試會紅。
  - 測試：兩批合成資料都通過 Zod（正式匯出檔在 T009 commit 時加進來）；多一個欄位、少一個欄位、型別不對都是合約錯誤；網路錯誤與 5xx 重試、合約錯誤不重試。
  - 驗收：`npm audit` 結果記在回報；`npm run build` 結束碼 0；`uv run pytest tests/dashboard` 通過。
- [x] T006 研究摘要與對照實驗（研究摘要由 T022 的首屏取代，2×2 由 T024 改成圖）：`src/composables/useSelection.ts`、`src/components/SourceValue.vue`、`src/format/`；`views/overview`、`views/comparison`（2×2、差值圖、實驗對照）。
  - 用處：讀者 30 秒內看到主要比較與代價，點結論或差值會帶著條件往下找證據。
  - 測試：資料替換（兩批合成資料的摘要、四格、差值點、區間與題數逐欄相符）、缺值文字、網址還原與上一頁、不合法組合的原因與重設、區間碰零與越低越好的判讀。
  - 驗收：`npm run build` 結束碼 0。
- [ ] T019 修正 `--check`：commit 與未提交變更兩欄取自磁碟上的 `manifest.json`（plan 的「寫檔」）。只改 `src/dashboard/export.py` 與 `tests/dashboard/test_export.py`。
  - 用處：把匯出結果 commit 之後，README 教的 `--check` 仍然回 0；資料真的和來源不一致時才回 1。
  - 測試：匯出後 HEAD 前進、工作目錄變乾淨，`--check` 回 0；改一個資料檔回 1；`manifest.json` 壞掉回 1。
  - 驗收：`uv run pytest tests/dashboard` 通過，新測試在修正前是紅的。
- [ ] T020 匯出首屏預選與題數：`configs/dashboard/dashboard.yaml` 加 `showcase`；`src/dashboard/contract.py`、`build.py`、`cases.py` 匯出 `cases/index.json` 的 `showcase` 與 `experiments.json` 每格的 `counts`；`tests/dashboard/fixture.py` 的合成資料補齊雙方皆對、皆錯、語法錯誤、Schema 失敗、重複呼叫，以及改善與退化的展示題。只改 Python 與設定，不改 `dashboard/`。
  - 用處：首屏的展示題與題數都有匯出欄位可追，不從四捨五入的比率回推。
  - 測試：兩筆預選任一筆不在索引裡就停止；退化案例那筆的狀態不是退化就停止；題數與 `metrics.json` 的比率乘回題數一致，不一致就停止；`valid_not_exact` 由逐題旗標計算；兩批合成資料的題數不同。
  - 驗收：`uv run pytest tests/dashboard` 通過。
- [ ] T009 重新匯出 `dashboard/public/data/`：T019、T020 都 commit 之後，先確認被追蹤的檔都沒有修改（`uncommitted_changes` 取自 `git status --porcelain --untracked-files=no`，工作目錄裡改過的 `schema.spec.ts` 要先回到 HEAD 的內容），執行 `uv run python -m src.dashboard.export`；匯出完才改下面這些檔：重新產生 `dashboard/tests/fixtures/a`、`b`；前端 Zod schema 加上 `showcase` 與 `counts`；`tests/service/schema.spec.ts` 的漂移測試加上這個資料夾；新增 `dashboard/README.md` 寫出打開頁面與更新資料的指令。一次 commit。
  - 用處：`manifest.json` 記的是已 commit 的匯出程式，`uncommitted_changes` 為 false，「設定與重現」區寫的版本可以追查；人照 README 就能自己打開頁面。
  - 驗收：`manifest.json` 的 `exporter_commit` 等於匯出當下的 HEAD、`uncommitted_changes` 為 false；`--check` 結束碼 0；`npm run build` 結束碼 0；`npm run dev` 後首頁與 `data/manifest.json` 回 200。
- [ ] T021 隱藏未完成的區塊：`views/dashboard` 的側欄與頁面只列已完成的區塊；連到未完成區塊的按鈕不顯示；390 寬不發生整頁水平捲動。
  - 用處：讀者不會捲到只有標題的區塊，也不會被按鈕帶到空標題。
  - 測試：側欄項目與頁面區塊都等於已完成的清單；研究摘要裡指向未完成區塊的「看證據」不出現。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
- [ ] T022 首屏：`views/overview` 改成規格第 4.1 節的六段（標題、決策對照與換題、全測試集結果、限制列、退化案例；補充問答的風險獨立標成另一批實驗），`composables/useSelection.ts` 加 `item`。
  - 用處：讀者五秒看懂模型負責什麼，十五秒看懂為什麼兩份合法的 JSON 只有一份答對。
  - 測試：資料替換（兩批合成資料的題目、動作、判決、長條、題數與來源逐欄相符）；雙方皆對、皆錯、語法錯誤、Schema 失敗、重複呼叫的判決；改善與退化的評語與顏色反轉；快速換題不出現上一題的評語；明細缺檔顯示錯誤與重試；相同摘要只出現一次；網址指定的題目不存在時說明原因。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖，首屏看得到完整題目、兩組決策、判決與評分入口。
- [ ] T023 逐題評分：`views/cases` 的評分畫面（規格第 4.7 節「逐題評分」），首屏的「查看這題怎麼評分」接上。
  - 用處：三十秒內找到一分怎麼算、分母是什麼、這題在其他 seed 的結果。
  - 測試：資料替換；語法失敗時後續列為「未能判定」；動作不同時參數列的說明；原始 JSON 以純文字呈現；切 seed 保留題號並更新狀態；深連結重新整理還原；返回首屏還原題目、捲動與焦點；鍵盤可換題、看原始輸出、返回。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖；請一位沒讀過文件的人從展示題查到 0 分的原因並解釋分母。
- [ ] T024 2×2 改成圖：`views/comparison` 的四格矩陣與 C、D 各 seed 的點，點差值進入同組案例；固定條件改成白話標籤，不印設定檔鍵名。
  - 用處：一眼看出格式限制與微調各自帶來多少。
  - 測試：資料替換；點差值後網址帶比較組並捲到案例。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
- [ ] T007 混淆矩陣與案例清單：`views/confusion`、`views/cases` 的清單與篩選（單題評分已在 T023）。
  - 用處：從矩陣格或差值點一路追到單題的標準答案、原始輸出與評分依據。
  - 測試：資料替換；清單只請求一次 `cases/index.json`、篩選不請求明細、首次點一題只多一次請求；矩陣點選後篩選連動並清掉衝突的預設；三個 seed 都退化的題目；仍需追問 9 題子集的兩欄與點選後的題號。
  - 驗收：`npm run build` 結束碼 0。
- [ ] T008 其餘區塊：`views/training`、`views/resources`、`views/config`，以及 `views/playground` 的外框（執行紀錄區只有空的外框；即時判斷區只有「沒有邀請」「推論服務離線」兩種狀態）。
  - 用處：九個區塊都在，訓練、資源、設定可以追到來源 run，沒有邀請或服務離線時其他區塊照常可讀。
  - 測試：資料替換、缺值文字、對數軸遇到零或負值的提示、兩個 run 只顯示不同欄位、複製重現指令。
  - 驗收：`npm run build` 結束碼 0；把摘要分數改成固定值時 `npm run build` 失敗（scratch 腳本改一份複本驗證）。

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

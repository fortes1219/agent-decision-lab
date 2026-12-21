# Tasks: 實驗儀表板

**Input**: `specs/004-dashboard/` 的 spec.md、plan.md、research.md

每一項寫明對產品的用處、可改的檔與驗收指令，一項一次 commit。一項做完時，`dashboard/` 底下所有新增與修改的檔都屬於這一項，不留下一項做到一半的東西；做完到 commit 之間不再改 `dashboard/`。每一項的「範圍：」行用反引號列出這一項可以改的 repo 路徑（可用 `*`、`**`）；只有已 commit 的範圍算數，要放寬就先改這一行並 commit。依段落順序做，前一段驗收通過才往下。清單做完就停。

會改畫面的項目，做完時照 `dashboard/README.md` 的指令（`npm install`、`npm run dev`）打開頁面，看過改到的區塊；回報寫出要打的指令與網址。人照 README 打不開的東西不算做完。畫面項目另附 1440 × 900、1366 × 768、390 寬的截圖（plan 的 Execution limits），並以規格第 1 節的十秒標準自查：第一次打開的人十秒內看不出這頁在測什麼、重點數字是哪一個，就不算做完。

Phase 2 先打通「首屏 → 逐題評分 → 返回」（T019–T023），再做其他區塊。T009 排在 T020 之後，只匯出一次。規格 v0.6 改資訊架構後，依 T025–T030、T032、T033、T031、T034、T024 的順序做，再做 T007、T008。

會改畫面的項目另外逐畫面檢查規格第 3 節的「同時看得到」表。首頁首段須用白話說明 LoRA 微調的目的。導覽層的比較欄名沿用白話名稱，組別代號、run ID 與 seed 收在技術細節。讀者不需要先理解這些代號就能使用畫面。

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
- [x] T019 修正 `--check`：commit 與未提交變更兩欄取自磁碟上的 `manifest.json`（plan 的「寫檔」）。只改 `src/dashboard/export.py` 與 `tests/dashboard/test_export.py`。
  - 用處：把匯出結果 commit 之後，README 教的 `--check` 仍然回 0；資料真的和來源不一致時才回 1。
  - 測試：匯出後 HEAD 前進、工作目錄變乾淨，`--check` 回 0；改一個資料檔回 1；`manifest.json` 壞掉回 1。
  - 驗收：`uv run pytest tests/dashboard` 通過，新測試在修正前是紅的。
- [x] T020 匯出首屏預選與題數：`configs/dashboard/dashboard.yaml` 加 `showcase`；`src/dashboard/contract.py`、`build.py`、`cases.py` 匯出 `cases/index.json` 的 `showcase` 與 `experiments.json` 每格的 `counts`；`tests/dashboard/fixture.py` 的合成資料補齊雙方皆對、皆錯、語法錯誤、Schema 失敗、重複呼叫，以及改善與退化的展示題。只改 Python 與設定，不改 `dashboard/`。
  - 用處：首屏的展示題與題數都有匯出欄位可追，不從四捨五入的比率回推。
  - 測試：兩筆預選任一筆不在索引裡就停止；退化案例那筆的狀態不是退化就停止；題數與 `metrics.json` 的比率乘回題數一致；`valid_not_exact` 由逐題旗標計算；兩批合成資料的題數不同。
  - 驗收：`uv run pytest tests/dashboard` 通過。
- [x] T009 重新匯出 `dashboard/public/data/`：T019、T020 都 commit 之後，先確認被追蹤的檔都沒有修改（`uncommitted_changes` 取自 `git status --porcelain --untracked-files=no`，工作目錄裡改過的 `schema.spec.ts` 要先回到 HEAD 的內容），執行 `uv run python -m src.dashboard.export`；匯出完才改下面這些檔：重新產生 `dashboard/tests/fixtures/a`、`b`；前端 Zod schema 加上 `showcase` 與 `counts`；`tests/service/schema.spec.ts` 的漂移測試加上這個資料夾；新增 `dashboard/README.md` 寫出打開頁面與更新資料的指令。一次 commit。
  - 用處：`manifest.json` 記的是已 commit 的匯出程式，`uncommitted_changes` 為 false，「設定與重現」區寫的版本可以追查；人照 README 就能自己打開頁面。
  - 驗收：`manifest.json` 的 `exporter_commit` 等於匯出當下的 HEAD、`uncommitted_changes` 為 false；`--check` 結束碼 0；`npm run build` 結束碼 0；`npm run dev` 後首頁與 `data/manifest.json` 回 200。
- [x] T021 隱藏未完成的區塊：`views/dashboard` 的側欄與頁面只列已完成的區塊；連到未完成區塊的按鈕不顯示；390 寬不發生整頁水平捲動。
  - 用處：讀者不會捲到只有標題的區塊，也不會被按鈕帶到空標題。
  - 測試：側欄項目與頁面區塊都等於已完成的清單；研究摘要裡指向未完成區塊的「看證據」不出現。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
- [x] T022 首屏：`views/overview` 改成規格第 4.1 節的六段（標題、決策對照與換題、全測試集結果、限制列、退化案例；補充問答的風險獨立標成另一批實驗），`composables/useSelection.ts` 加 `item`。
  - 用處：讀者五秒看懂模型負責什麼，十五秒看懂為什麼兩份合法的 JSON 只有一份答對。
  - 測試：資料替換（兩批合成資料的題目、動作、判決、長條、題數與來源逐欄相符）；雙方皆對、皆錯、語法錯誤、Schema 失敗、重複呼叫的判決；改善與退化的評語與顏色反轉；快速換題不出現上一題的評語；明細缺檔顯示錯誤與重試；相同摘要只出現一次；網址指定的題目不存在時說明原因。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖，首屏看得到完整題目、兩組決策、判決與評分入口。
- [x] T023 逐題評分：`views/cases` 的評分畫面（規格第 4.7 節「逐題評分」），首屏的「查看這題怎麼評分」接上。
  - 用處：三十秒內找到一分怎麼算、分母是什麼、這題在其他 seed 的結果。
  - 測試：資料替換；語法失敗時後續列為「未能判定」；動作不同時參數列的說明；原始 JSON 以純文字呈現；切 seed 保留題號並更新狀態；深連結重新整理還原；返回首屏還原題目、捲動與焦點；鍵盤可換題、看原始輸出、返回。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖；請一位沒讀過文件的人從展示題查到 0 分的原因並解釋分母。
- [x] T025 規格 v0.6：`specs/004-dashboard/spec.md`、`plan.md`、`tasks.md` 改成一次一個畫面的資訊架構、訓練題庫與導覽設定。只改這三份。
  - 用處：之後每張卡都有寫清楚的畫面、資料與驗收可對。
- [x] T026 匯出訓練題庫與導覽設定：`configs/dashboard/dashboard.yaml` 加 `guide`；`src/dashboard/contract.py`、`sources.py`、`build.py` 匯出 `training-examples.json` 與 `guide.json`；`tests/dashboard/fixture.py` 的合成資料補訓練題與導覽設定。只改 Python 與設定，不改 `dashboard/`。
  - 用處：導覽、題庫與評分的訓練題、版本名稱與捷徑都有匯出欄位可追，不寫進元件。
  - 測試：題數、動作數、分類數與多動作題數由資料計算；訓練題或例題不在 train 就停止；例題的標準答案不含它代表的動作就停止；版本名稱缺 seed 或重複就停止；捷徑不是比較組的題目、或在預選版本上沒有剛好涵蓋四種狀態就停止（含換了預選版本就報錯的一筆）；題號重複與空清單就停止；錯誤訊息不印題目內容；兩批合成資料的題庫不同。
  - 驗收：`uv run pytest tests/dashboard` 通過。
- [x] T027 重新匯出 `dashboard/public/data/`：做法與驗收同 T009；前端 Zod schema 加上 `training-examples.json` 與 `guide.json`；重新產生 `dashboard/tests/fixtures/a`、`b`；漂移測試涵蓋這兩份。一次 commit。
  - 驗收：`manifest.json` 的 `exporter_commit` 等於匯出當下的 HEAD、`uncommitted_changes` 為 false；`--check` 結束碼 0；`npm run build` 結束碼 0。
- [x] T028 一次一個畫面：`views/dashboard` 改成頂列畫面導覽、依 hash 只顯示一個畫面；深入分析放既有的實驗對照；`useSelection` 的 `show` 改成切畫面；刪除 `useHashScroll`。
  - 用處：讀者一次只讀一件事；帶 hash 的網址直接落在畫面標題。
  - 測試：導覽只列已完成的畫面；hash 指定的畫面才掛載；沒有 hash 顯示實驗導覽；換畫面後焦點在標題；帶 hash 直接開、重新整理、從導覽進評分再返回，落點都在標題；返回還原位置與焦點。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
- [x] T029 實驗導覽：`views/overview` 改成規格第 4.1 節（左卡訓練題、右卡測試題與兩邊得分、三個版本的比對、整體結果列、限制列），移除換題選單與退化案例列。
  - 用處：讀者五秒內看到模型學了什麼、考了什麼、原始模型錯在哪裡。
  - 原版測試涵蓋資料替換、三個版本相同與不同的兩種寫法、載入進度、改善與退化的評語與顏色、導覽層用語與題庫連結中的訓練題號。
  - v0.7 待實作與驗證。首頁首段須出現 LoRA 微調及其目的，並交代整題判分方式。更新導覽測試，分開檢查首段與比較欄名，保留組別代號、run ID 與 seed 的顯示限制。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖，第一屏看得到訓練題、測試題、兩邊得分與評分入口。
- [x] T030 訓練題庫：新增 `views/examples`（規格第 4.10 節）。
  - 用處：讀者查得到模型學過的每一道題與標準答案。
  - 測試：資料替換；搜尋忽略前後空白與大小寫；分類與搜尋取交集；條件改變回第一頁；三個入口落在對應的那一題與頁碼並標出那一列；讀者翻頁或改條件後網址拿掉題號；重新整理還原；正在對照的測試題只在帶測試題時顯示，按鈕回到那一題；題庫讀不到時說明來源並重試，不改用測試題；進畫面才請求題庫。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
- [x] T032 匯出失敗時保留舊資料：`src/dashboard/export.py` 的 `write()` 改成新資料寫好之後才換掉舊的 `dashboard/public/data/`；換的那一步失敗時，舊資料夾原封不動、暫存資料夾清掉。
  - 用處：匯出中途失敗（例如資料夾被開著的 dev server 佔住）時，頁面的資料不會消失。
  - 測試：換資料夾那一步失敗時，舊資料夾的每個檔都還在且內容不變、沒有留下暫存資料夾；成功時輸出與現在相同。
  - 驗收：`uv run pytest tests/dashboard` 通過；`uv run --no-sync python -m src.dashboard.export --check` 結束碼 0。
  - 範圍：`src/dashboard/export.py`、`tests/dashboard/test_export.py`
- [x] T033 型別檢查看得到 Nuxt UI 元件：`dashboard/package.json` 的 `build` 改成 `vite build` 之後才跑 `vue-tsc`（Nuxt UI 的 Vue 安裝頁：型別宣告檔只在 Vite 執行時產生，型別檢查放在 build 之後）；`plan.md` 的 build 順序同步。
  - 用處：從乾淨的 clone 跑 `npm run build`，型別檢查讀到完整的 `components.d.ts`，Nuxt UI 元件的屬性與事件參數真的被檢查。
  - 測試：刪掉 `components.d.ts` 與 `auto-imports.d.ts` 後跑 `npm run build`，結束碼 0，且型別檢查讀到的 `components.d.ts` 列出樣板用到的每一個 Nuxt UI 元件；在一個 Nuxt UI 元件上傳錯型別的屬性（scratch 複本），`npm run build` 失敗。
  - 驗收：上述兩項；`npm run build` 結束碼 0。
  - 範圍：`dashboard/package.json`、`dashboard/README.md`
- [x] T031 逐題評分改版：`views/cases` 改成規格第 4.7 節「逐題評分」（題目區固定在上方、兩邊答案與「為什麼」、版本按鈕、三個版本並排、配對訓練題卡、技術明細可展開、捷徑、篩選外題目的摘要）。
  - 用處：讀者不用讀五列檢查就知道哪個值錯了、應該是什麼。
  - 測試：資料替換；「為什麼」的句型與欄位片段（多做、少做、格式錯誤、動作不對、參數不對、全部符合）；換版本保留題號、原始模型與篩選；慢請求不蓋過新選取；篩選外題目顯示摘要與清除；配對訓練題卡只在導覽那題出現；展開全部明細後題目區仍在畫面內；語法失敗與無效輸出的既有判定；鍵盤可換題、換版本、看明細、返回。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
  - 範圍：`dashboard/src/views/cases/**`、`dashboard/tests/views/cases/**`
- [x] T034 逐題評分的兩欄一律用白話名稱：`configs/dashboard/dashboard.yaml` 加 `plain_labels`，每個實驗的每一格各一個導覽層名稱（e1：B 原始模型、D 微調後，A、C 另註「不限制格式」；追問兩組：old 微調後、new 重訓後；e6a 兩組照格寫出模型與精度）。匯出成 `experiments.json` 每格的 `plain_label`；缺任何一格，或名稱含「LoRA」，匯出停止。逐題評分的答案欄與「這一分怎麼算」改讀 `plain_label`，刪掉前端用 2×2 列名推名稱的 `SIDE_NAMES` 與 `plainNameOf` 查表。深入分析照舊用 `cell_labels`。重新匯出 `dashboard/public/data/`。
  - 用處：從深入分析點進追問、e6a 或同一列的 2×2 比較時，答案欄不出現「E1 LoRA」「重訓 LoRA」，兩欄名稱也不會一樣。
  - 測試：Pydantic 與 Zod 合約多一個欄位；缺一格名稱、名稱含 LoRA 時匯出失敗；資料替換；逐題評分在導覽那組、追問那組、C 對 D 三種比較組的兩欄名稱。
  - 驗收：`uv run pytest tests/dashboard` 與 `npm run build` 通過；匯出 `--check` 回 0；三種尺寸截圖。
  - 範圍：`configs/dashboard/dashboard.yaml`、`src/dashboard/**`、`tests/dashboard/**`、`dashboard/src/service/schema/**`、`dashboard/src/composables/decision.ts`、`dashboard/src/views/cases/**`、`dashboard/tests/**`、`dashboard/public/data/**`、`specs/004-dashboard/plan.md`
- [x] T024 整體結果：`views/comparison` 的 `#results` 畫面（規格第 4.2 節：三個數字、三個版本各答對幾題、2×2 與格式合規卻選錯的題數、可展開的統計方法），點差值進入同組逐題評分；固定條件改成白話標籤，不印設定檔鍵名。
  - 用處：一眼看出微調帶來多少，三個版本是同一份考卷的三次結果。
  - 測試：資料替換；平均用未四捨五入的比率；題數讀匯出欄位；點差值後網址帶比較組並切到逐題評分。
  - 驗收：`npm run build` 結束碼 0；三種尺寸截圖。
  - 範圍：`dashboard/src/views/comparison/**`、`dashboard/tests/views/**`、`specs/004-dashboard/plan.md`
- [x] T007 混淆矩陣與案例清單：深入分析裡的 `views/confusion`、`views/cases` 的清單與篩選（單題評分已在 T023、T031）。
  - 用處：從矩陣格或差值點一路追到單題的標準答案、原始輸出與評分依據。
  - 測試：資料替換；清單只請求一次 `cases/index.json`、篩選不請求明細、首次點一題只多一次請求；矩陣點選後篩選連動並清掉衝突的預設；三個 seed 都退化的題目；仍需追問 9 題子集的兩欄與點選後的題號。
  - 驗收：`npm run build` 結束碼 0。
  - 範圍：`dashboard/src/views/confusion/**`、`dashboard/src/views/cases/**`、`dashboard/src/views/dashboard/**`、`dashboard/src/constants.ts`、`dashboard/src/service/schema/selection.ts`、`dashboard/src/queries/**`、`dashboard/src/composables/useSelection.ts`、`dashboard/tests/views/**`、`dashboard/tests/helpers/**`、`dashboard/tests/composables/**`、`specs/004-dashboard/plan.md`
卡片合成四組，一組一個 commit。測試只驗運作正常、打包得過、部署得起來。

## Phase 3: 執行紀錄

- [x] T010 `src/agent/trace.py`、`recording.py`；`graph.py` 加 `trace` 參數；`tools.py` 加模擬延遲；`deciders.py` 加 `LlamaDecider`；匯出加上 `traces/` 與規格 5.4 第 5 項的檢查（`src/dashboard/traces.py`）。
  - 驗收：`uv run pytest tests/agent tests/dashboard` 通過，含「開關紀錄時節點順序、工具呼叫與回覆一致」。
- [x] T011 `configs/traces.yaml`、`scripts/record_traces.py`；`psutil` 只在錄製時載入，基本安裝也能跑全部測試。
- [x] T012＋T013 錄製與匯出：確認機器沒有其他吃重 CPU 的工作後，以 CPU、below-normal 優先權錄製四段，錄不到就停下回報；接著重新匯出 `dashboard/public/data/`，做法與驗收同 T009，`manifest.json` 的 `traces` 列出四段。
  - 範圍：`scripts/record_traces.py`、`src/agent/**`、`results/traces/**`、`dashboard/public/data/**`、`src/dashboard/**`、`tests/dashboard/**`
- [x] T008＋T014 深入分析其餘區塊與執行紀錄：`views/training`、`views/resources`、`views/config`；`views/playground` 的執行紀錄播放器（狀態機與事件檢視），即時判斷區先只有「沒有邀請」「推論服務離線」兩種狀態。
  - 用處：九個區塊都在，訓練、資源、設定可以追到來源 run；執行紀錄不需要邀請、服務離線時也能看。
  - 測試：資料替換。
  - 驗收：`uv run pytest tests/dashboard` 與 `npm run build` 通過。
  - 範圍：`dashboard/src/views/training/**`、`dashboard/src/views/resources/**`、`dashboard/src/views/config/**`、`dashboard/src/views/playground/**`、`dashboard/src/views/dashboard/**`、`dashboard/src/constants.ts`、`dashboard/src/queries/**`、`dashboard/src/components/**`、`dashboard/tests/views/**`、`dashboard/tests/helpers/**`、`specs/004-dashboard/plan.md`

## Phase 4: 即時判斷與 gateway

- [x] T015＋T016 gateway 與即時判斷區：`research.md` 補 gateway 的 crate；`gateway/` 實作；前端即時判斷區接同一個 API：兩側各自更新、反問補充、對話不同時停止差值、單側失敗與重試、各種不可用狀態。
  - 驗收：`cargo test` 與 `npm run build` 通過。
  - 範圍：`gateway/**`、`dashboard/src/views/playground/**`、`dashboard/src/service/**`、`dashboard/src/queries/**`、`dashboard/src/components/**`、`dashboard/src/constants.ts`、`dashboard/vite.config.ts`、`dashboard/tests/**`、`specs/004-dashboard/plan.md`

## Phase 5: Docker

- [x] T017＋T018 Docker 與本機驗證：`deploy/Dockerfile`、`deploy/docker-compose.yml`、`deploy/DEPLOY.md`；本機起得來（Docker Desktop 沒開就先停下回報）、兩個模型以 validation 前 10 題比對 Windows 執行檔的輸出、重啟後恢復、`down` 乾淨。
  - 範圍：`deploy/**`、`dashboard/README.md`、`gateway/**`、`specs/004-dashboard/plan.md`

## Phase 6: 追溯路徑

從統計結果一路點到原始資料：發現異常 → 定位題目 → 查看證據 → 理解錯誤 → 評估改善方式。訓練題庫展示模型學了什麼，測試題庫展示模型學得怎麼樣。

- [x] T040 彈出層圖層：下拉選單、彈出框、提示框的內容蓋在黏住的題目列、對照列與頁首之上。
  - 驗收：`npm run build` 結束碼 0；逐題評分的題目選單、往下捲後的「實驗版本」彈出框（逐題評分與訓練題庫對照列）都不被蓋住。
  - 範圍：`dashboard/vite.config.ts`
- [x] T041 測試題庫畫面：逐題案例從深入分析移成頂列的獨立畫面「測試題庫」（`#tests`）。清單改成表格：題目、預期動作、原始模型、微調後（✓／✗）、結果、操作「查看詳情 →」；整列可點、有 hover。打開時預設「原始模型 → 微調後」、版本甲，先列退化（改匯出設定的預設）。這個畫面屬於導覽層：比較組與 seed 改用「原始模型／微調後」「版本甲／乙／丙」，不出現 seed、run ID、E1、B、D；技術名稱放進可展開的技術細節。篩選、狀態、網址照舊。混淆矩陣的格子、差值圖、結論的「看證據」改連到這個畫面。
  - 驗收：`npm run build` 結束碼 0；1366 與 390 截圖。
  - 範圍：`configs/dashboard/**`、`src/dashboard/**`、`tests/dashboard/**`、`dashboard/public/data/**`、`dashboard/src/views/cases/**`、`dashboard/src/views/dashboard/**`、`dashboard/src/views/confusion/**`、`dashboard/src/views/comparison/**`、`dashboard/src/views/analysis/**`、`dashboard/src/constants.ts`、`dashboard/src/service/schema/selection.ts`、`dashboard/src/composables/useSelection.ts`、`dashboard/tests/**`
- [x] T042 怎麼問會更好：逐題評分在「為什麼」正下方加一區，預設展開。閱讀順序：原題、標準答案、前後決策、為什麼、怎麼問會更好、各版本、技術細節。
  - 示範題：`datasets/test_rewrites.jsonl`（10 題、30 個問法，測試集那一側撰寫並凍結 SHA-256）。每題三種問法（資訊不足、部分明確、完全明確）、預期行為與一句改善關鍵。評測腳本讀檔前比對雜湊。畫面寫明「看過原題結果後寫的示範題，不計入任何指標」，匯出時不併進任何分母。
  - 實測：用「帶入即時判斷」會跑的同兩顆模型（原始模型 Q4_K_M、微調後 Q4_K_M，llama.cpp、只用 CPU、Docker 容器），解碼與 Schema 同主實驗；畫面寫出模型與量測環境，每種問法顯示實測的動作與得分。和原題一字相同的 5 個問法當重現檢查，結果不同照實寫出。
  - 怎麼找到的：匯出時依標準答案與題目文字切片（指代詞缺公司、缺公司無指代、缺指標有／無提示字、缺兩項、多動作四種），對訓練集 500 題算「同型態幾題」、對測試集 300 題算微調後 Q4_K_M「同型態答對幾題」，示範題下方顯示這兩個數字；沒有切片的題寫「不知道」。寫出限制：切片是看過結果後定的、題數少、是相關不是因果、沒有重訓驗證。方法出處：Gardner et al. 2020（arXiv:2004.02709，contrast sets）、Ribeiro et al. 2020（arXiv:2005.04118，CheckList）。
  - 每種問法有「帶入即時判斷」。
  - 驗收：`npm run build` 結束碼 0；用真的匯出檔看 te-0121 與 te-0290，1366 與 390 截圖。
  - 範圍：`configs/experiments/**`、`src/evaluate.py`、`src/infer_llama.py`、`src/config.py`、`scripts/run_rewrites.py`、`results/rewrites-*/**`、`configs/dashboard/**`、`src/dashboard/**`、`tests/dashboard/**`、`dashboard/public/data/**`、`dashboard/src/views/cases/**`、`dashboard/src/views/playground/**`、`dashboard/src/service/schema/**`、`dashboard/tests/**`
- [x] T043 訓練題詳情：訓練題清單加操作欄「查看詳情 →」，整列可點；抽屜顯示訓練原文、教給模型的 JSON 標註、每個工具呼叫的參數表、上一題／下一題，網址帶題號。
  - 驗收：`npm run build` 結束碼 0；1366 與 390 截圖。
  - 範圍：`dashboard/src/views/examples/**`、`dashboard/src/components/**`、`dashboard/tests/**`
- [x] T044 整體結果追溯：三個數字、三個版本的長條、差值圖每一列都能點進測試題庫並套好條件。原始模型 → 原始模型答錯的題；微調平均與各版本 → 該版本答錯的題；差值 → 改善與退化。新增篩選「哪一邊答對或答錯」（`outcome`）。另修標準答案句子：不指定公司的文件不再印出空引號（`ACTION_SENTENCES.retrieve`）。每個入口都有畫面上的「回到上一個畫面」，回來時捲動位置與焦點還原：返回用 `router.back()`，篩選改用 `router.replace`；捲動交給 vue-router 的 `ScrollRestoration` 與 `useScrollRestoration()`（https://router.vuejs.org/experimental/scroll-restoration.html ；本專案的 vue-router 5.7.5 把 `scrollBehavior` 標為淘汰，`node_modules/vue-router/dist/createDataLoader-40444d67.d.ts:1475`）；消融明細拿掉展開動畫，畫面重新顯示時不再重播、不推動已還原的位置。
  - 驗收：`npm run build` 結束碼 0；每個入口點一次，落點的篩選與題數對得上畫面上的數字。
  - 範圍：`dashboard/src/views/comparison/**`、`dashboard/src/views/cases/**`、`dashboard/src/service/schema/selection.ts`、`dashboard/src/views/dashboard/**`、`dashboard/tests/**`、`dashboard/src/constants.ts`、`dashboard/src/views/confusion/**`、`dashboard/src/main.ts`、`dashboard/src/views/overview/**`、`dashboard/src/composables/useSelection.ts`、`dashboard/src/composables/useReturnPoint.ts`、`dashboard/src/views/examples/**`、`dashboard/src/views/playground/**`
- [x] T045 人工複核狀態：每個資料集的複核狀態寫在 `configs/dashboard/dashboard.yaml` 的資料集設定（`human_review`：`not_reviewed` 或 `author_reviewed`），匯出到 `runs.json` 每個資料集的 `human_review`；設定頁、逐題評分與實驗導覽的資料來源說明都讀它，不再各自寫死「尚未經人工複核」。單輪測試題（`test`）標為作者已複核，其他資料集維持未複核。限制清單 `generated-data` 改寫成現在的事實：單輪測試題 300 題由作者一人在評測結果出來後逐題看過、未作修改；補充問答、示範題、訓練與驗證資料未經人工複核。重新匯出資料。
  - 驗收：`npm run build` 結束碼 0；匯出測試通過；設定頁、逐題評分、實驗導覽各看一次，單輪測試題顯示已複核、補充問答顯示未複核。
  - 範圍：`configs/dashboard/**`、`src/dashboard/**`、`tests/dashboard/**`、`dashboard/public/data/**`、`dashboard/src/constants.ts`、`dashboard/src/service/schema/**`、`dashboard/src/views/config/**`、`dashboard/src/views/cases/**`、`dashboard/src/views/overview/**`、`dashboard/tests/**`
- [x] T046 顯示複核限制：深入分析的限制清單顯示 `generated-data` 那一則（從 `STATED_ELSEWHERE` 拿掉），寫明哪些資料由作者一人在評測後複核、哪些沒有；各畫面的資料來源說明不變。
  - 驗收：`npm run build` 結束碼 0；深入分析的限制清單出現這一則，題數來自資料，其他限制都還在；1366 與 390 截圖不橫捲。
  - 範圍：`dashboard/src/views/analysis/**`、`dashboard/tests/**`
- [x] T047 乾淨的匯出：T046 commit 之後，從沒有未提交變更的工作目錄重新匯出一次，頂列不再顯示「匯出時有未提交的變更」。
  - 驗收：`manifest.json` 的 `uncommitted_changes` 為 `false`，`exporter_commit` 等於當時的 HEAD；`git diff` 只有 `manifest.json`。
  - 範圍：`dashboard/public/data/**`
- [x] T048 第一版 README：`README.md`（英文）與 `README_tzh.md`（繁體中文）。第一屏：一句話結論、E1 2×2 結果表、混淆矩陣（LoRA＋CD，seed 17）、loss 曲線（mermaid `xychart-beta`），都由 `src/report.py` 的函式產生，用 cog（`cogapp`）寫進 README 的標記區塊，不手抄數字；結論與結果表讀 `results/e1/report.json`，混淆矩陣與 loss 讀已提交的 `dashboard/public/data/`。before / after 對照要 test 題目原文，這一版改連到線上逐題評分畫面。其後依序是：線上頁的入口（不放 key，即時判斷要邀請連結）、資料集怎麼產生（train 與 test 由不同模型產生、分組隔離、test 雜湊凍結、人工複核的範圍與限制）、怎麼重現（安裝、訓練 notebook、評測、產生報表、重跑 cog、重建儀表板、本機開頁面、模型檔不在 git 與怎麼建）、部署（連到 `deploy/DEPLOY.md`）、限制、授權。不連 gitignore 的檔。文字之後交給潤飾接手。
  - 驗收：`uv run --no-sync cog --check README.md README_tzh.md` 通過；兩份 README 沒有本機路徑、伺服器 IP 或內部用語；`uv run --no-sync python -m pytest tests/test_report.py -q` 通過。
  - 範圍：`README.md`、`README_tzh.md`、`src/report.py`、`tests/test_report.py`、`pyproject.toml`、`uv.lock`

- [x] T049 即時判斷提到最前面：上方選單第一項是「即時判斷」，網址 `#playground`，畫面只放即時判斷與執行紀錄；深入分析不再放。邀請連結點開直接落在這個畫面（閘道的 `LANDING` 改成 `/#playground`），第一眼就是輸入框。沒有邀請連結時，不帶網址的預設畫面仍是實驗導覽。從逐題評分「帶入即時判斷」與回到原題照舊。
  - 驗收：`npm run build` 結束碼 0；閘道測試通過；`#playground` 第一屏看得到輸入框（1366 與 390，fixture 資料）；帶入即時判斷再回到原題，位置與焦點還原；部署後點邀請連結落在即時判斷。
  - 範圍：`dashboard/src/constants.ts`、`dashboard/src/views/dashboard/**`、`dashboard/src/views/playground/**`、`dashboard/src/views/cases/**`、`dashboard/tests/**`、`gateway/src/routes.rs`

- [ ] T050 即時判斷的截斷訊息：閘道回傳每一側結果時，多帶模型這次輸出的 token 數與是否因長度上限被截斷（llama-server 的 `finish_reason` 為 `length`）。被截斷時畫面不再只寫「格式錯誤」，改寫「輸出寫到 N token 上限被截斷，JSON 沒寫完」，N 來自回傳的資料。輸出上限不變（64，與評測相同）。
  - 驗收：`npm run build` 結束碼 0；閘道測試通過；部署後原始模型遇到會寫爆的句子顯示截斷訊息，正常的句子照舊。
  - 範圍：`gateway/src/**`、`dashboard/src/service/schema/live.ts`、`dashboard/src/views/playground/**`、`dashboard/tests/**`

## 之後再說

- 第 10 節 few-shot 對照（規格標為待決定）。

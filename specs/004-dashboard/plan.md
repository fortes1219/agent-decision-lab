# Implementation Plan: 實驗儀表板

**Branch**: `dev/rc-0.1.0` | **Date**: 2026-12-19 | **Spec**: `specs/004-dashboard/spec.md`（v0.6，SHA-256 `9a82470988444f766053f06f4b818dcafc2ee721afb6447cc6947e884167b6d7`）

## Summary

Python 匯出程式唯讀載入 `results/`、`datasets/`、`configs/`，沿用 `src/metrics.py` 重算與配對，通過驗證後把公開 JSON 寫到 `dashboard/public/data/`。Vue 單頁讀這些 JSON，一次顯示一個畫面（實驗導覽、訓練題庫、逐題評分、整體結果、深入分析），九個區塊分在這些畫面裡：每份 JSON 先過 Zod schema，由 TanStack Query 讀取與快取，選取狀態放在網址 query；介面用 Nuxt UI，圖表用 Nuxt UI 的 `UChart` 搭配 TanStack Charts。Agent 執行紀錄由 LangGraph agent 在執行時寫出，決策來自 llama.cpp 上的重訓版 Q4_K_M。即時判斷經 Rust gateway 轉給兩個 llama-server。全部以 Docker Compose 部署。

分五段依序做：資料匯出 → 靜態儀表板 → 執行紀錄 → 即時判斷與 gateway → Docker。靜態儀表板先打通「首屏 → 逐題評分 → 返回」；規格 v0.6 改資訊架構後，依序做訓練題庫與導覽設定的匯出 → 一次一個畫面 → 實驗導覽 → 訓練題庫 → 逐題評分 → 整體結果，再補深入分析的區塊。

## Technical Context

- **Language/Version**: Python ≥ 3.11（匯出、執行紀錄）、TypeScript 6 與 Vue 3.5（前端）、Rust 1.95（gateway）。
- **Primary Dependencies**: 前端套件見 `research.md`；gateway 的 crate 在第四段開工前補進 `research.md`。Python 不加套件。
- **Node.js**: `^22.24.0 || ^24.24.0 || >=26.15.1`（`research.md` 的 Decisions）。
- **Storage**: 沒有資料庫。匯出結果是 `dashboard/public/data/` 下的 JSON；執行紀錄是 `results/agent-traces/*.json`；gateway 的額度只在記憶體。
- **Testing**: pytest（`tests/dashboard/`、`tests/agent/`）、Vitest 加 happy-dom（`dashboard/tests/`，目錄鏡射 `dashboard/src/`）、`cargo test`（`gateway/`）。
- **Target**: 靜態網站與 gateway 在一個 Linux 容器；兩個 llama-server 各一個容器，只接內部網路。

## Worst-case scale

- 題目：單輪 300 題、補充 76 題；每題最多 8 個 tool call。
- run：E1 8 個、補充問答 6 個、迴歸 3 個、量化 8 個，共 25 個推論 run；訓練 run 6 個。
- 案例：376 題，每題一個明細檔；`cases/index.json` 每題一筆，每筆最多約 10 組比較 × 3 seed。
- 執行紀錄：4 到 5 段，每段最多 3 次決策、8 個 tool call × 3 次嘗試。

## Execution limits

- pytest 逾時 600 秒（匯出會重跑配對）；`npm run build` 逾時 600 秒；`npm install`、`cargo fetch` 只在需要時單獨執行。
- 錄製執行紀錄只用 CPU，llama-server 以 below-normal 優先權、`-t 2` 執行；開錄前先確認這台機器沒有其他吃重 CPU 的工作。
- Docker Desktop 沒有啟動時停下回報，不自行啟動。
- 畫面驗收用本機 Chrome 的無頭模式對 `npm run dev` 截圖，尺寸 1440 × 900、1366 × 768、390 寬；截圖只留在本機，不進 repo。

## Constitution Check

- 新套件都列在 `research.md`，附宣告與呼叫的出處、授權、advisory 查詢結果；沒有 GPL / AGPL。
- 開發時不打開 test 的內容。匯出程式經 `src.split.read_split` 讀 test，讀之前比對 SHA-256；匯出後的 `cases/test*/` 明細檔只用程式檢查結構與筆數。前端的版面與互動用合成資料開發。
- 工作範圍：只做 `tasks.md` 的項目。

## Project Structure

```text
configs/dashboard/
├── dashboard.yaml        # 要匯出的實驗、比較、預設選取、訓練分頁、資源來源、導覽設定
└── findings.yaml         # 研究摘要的文字與欄位參照
src/dashboard/
├── __init__.py
├── contract.py           # 每個匯出 JSON 的 Pydantic 模型
├── sources.py            # 讀 results、datasets、configs，在邊界驗證，記錄來源雜湊
├── build.py              # 各 JSON 的組裝函式，以 registry dict 對應檔名
├── cases.py              # 逐題分類、錯誤標籤、混淆矩陣配對
├── findings.py           # 解析欄位參照、檢查判讀方向
├── traces.py             # 讀執行紀錄並檢查規格 5.4 第 5 項
└── export.py             # CLI：匯出、驗證、位元組一致的寫檔
src/agent/
├── trace.py              # 執行紀錄：事件型別與執行中寫出的 recorder
├── recording.py          # 從事件判斷示範行為、檢查事件順序
└── （既有檔）            # graph.py 加 trace 參數；tools.py 加模擬延遲；deciders.py 加 LlamaDecider
scripts/
├── record_traces.py      # 依 configs/traces.yaml 錄製執行紀錄
└── to_gguf.py            # 加寫 results/gguf/files.json（檔名、大小、SHA-256）
configs/traces.yaml       # 每段的候選問題、補充內容、工具替身設定
dashboard/
├── package.json
├── vite.config.ts        # Nuxt UI 外掛；建置時禁止載入 tests/
├── vitest.config.ts
├── eslint.config.js
├── .prettierrc.json
├── tsconfig.json         # 與 tsconfig.app.json、tsconfig.node.json、tsconfig.vitest.json
├── index.html
├── scripts/
│   └── check-hardcode.mjs  # 規格 5.5 的靜態檢查
├── src/
│   ├── main.ts
│   ├── App.vue             # Nuxt UI 的 UApp 與路由出口
│   ├── assets/css/main.css
│   ├── router/index.ts     # 只有一條路由，選取狀態在 query
│   ├── service/
│   │   ├── schema/         # 每份 JSON 一個 Zod schema，依領域分檔
│   │   ├── contract/       # 每份 JSON 一條 GET 路由，只當型別來源
│   │   ├── api/            # 讀取函式；其他層的型別都從這裡 import
│   │   ├── request.ts      # 唯一的 axios
│   │   ├── ref.ts          # 數值在匯出檔裡的位置（file:path），寫法與摘要的欄位參照相同
│   │   └── error.ts        # AppError
│   ├── queries/            # keys.ts、query-client.ts、一個 hook 一個檔
│   ├── composables/        # useSelection：網址 query 的選取狀態；decision：一次決策的白話、函式寫法與判決；useReturnPoint：從評分或題庫返回的位置。導覽與評分共用
│   ├── components/         # SourceValue：數值與它的來源；LoadError：區塊讀不到檔時的說明；WrittenCall、ItemSwitcher：導覽與評分共用
│   ├── format/             # 百分比、pp、缺值文字；顯示精度與單位換算常數只放這裡
│   └── views/              # dashboard（頂列與畫面導覽，依 hash 顯示一個畫面；深入分析的區塊目錄）、overview（實驗導覽）、examples（訓練題庫）、cases（逐題評分與案例清單）、comparison（整體結果與實驗對照）、confusion、training、resources、playground、config
│       └── <feature>/      # XxxSection.vue、components/、composables/、constants.ts
├── public/data/            # 匯出結果（進 git，讓 Docker 只靠 repo 就能建置）
└── tests/                  # 鏡射 src/；fixtures/a、fixtures/b 由 tests/dashboard/fixture.py 產生，進 git，不進正式版
gateway/                    # Rust：靜態檔、邀請、額度、轉發推論
deploy/
├── docker-compose.yml
├── Dockerfile              # node 建置 → cargo 建置 → 非 root 的執行映像檔
└── DEPLOY.md
tests/dashboard/            # 匯出的 pytest
```

## Design notes

### 1. 匯出

**來源與邊界**

- `sources.py` 讀每個檔都經 Pydantic 解析：`metrics.json`、`report.json`、`env.json`、`config.yaml`、`loss.csv`、`predictions.jsonl`、`speed.json`、`configs/experiments/*.yaml`、執行紀錄。資料集一律經 `read_split`，從 `--root` 底下的 `datasets/` 讀，test 與 test_followup 先比對 SHA-256。
- 每讀一個來源就記下相對路徑與 SHA-256，寫進 `manifest.json` 的 `sources`。
- run 的 seed 寫在 `dashboard.yaml`，並與 `env.json` 推得的 seed 比對（推論 run 的 `inference.adapter` 指向訓練 run 的 `env.json`），不一致就停止。

**缺值**

- 數值欄位的型別是「數字或 `{"missing": "not_measured" | "not_recorded" | "not_applicable"}`」。未執行的實驗是 `not_measured`；run 沒存的欄位是 `not_recorded`（例如截斷旗標：predictions 沒有停止原因）；分母為零是 `not_applicable`。
- 必要來源檔缺少或解析失敗就停止匯出，錯誤訊息只寫檔名與原因代碼，不印題目內容。

**差值與區間**

- `observed_diff`：候選組各 run 的 `metrics.json` 平均減基準組平均。
- `bootstrap_mean_diff`、`low`、`high` 取自 `report.json`；`src/metrics.bootstrap` 加回傳有效次數 `valid_resamples`，重跑五份 report。重跑前後其他欄位逐欄比對要相同。
- 指標方向表 `METRIC_DIRECTION`：`false_tool_call_rate` 越低越好，其餘越高越好。區間判讀 `improved`、`regressed`、`unconfirmed`（含碰零）由匯出端依原始精度決定。

**逐題**

- 每題對每組比較、每個 seed 算兩側的完全命中與有沒有反問，分成 `regressed`、`improved`、`both_right`、`both_wrong`。比較定義在 `dashboard.yaml`：`e1-B..e1-D`（B 單次對 D 各 seed）、`e1-C..e1-D`、`e1-D..retrain`（單輪 300 題）、`fu-old..fu-new`（補充 76 題）、量化與後端的比較（只有 seed 17）。
- 錯誤標籤依配對結果：`format`（輸出不合法）、`clarify_timing`（標準與預測對 clarify 的有無不同）、`action`、`company`、`other_params`、`missed`、`extra`。
- 混淆矩陣沿用 `src.metrics.pair` 的配對順序。列是標準動作加「多出」，欄是預測動作加「漏掉」「格式錯誤」；不合法輸出的標準動作全部算「格式錯誤」，不再算漏掉。每格記決策次數、涉及的題號；對角線另記參數不符次數。
- 匯出時逐題核對索引與明細：鍵唯一、路徑不衝突、四類題數合計等於配對題數，否則停止。
- 首屏預選：`dashboard.yaml` 的 `showcase` 有 `experiment`、`pair`（寫法同 `cases.default`），以及 `featured`、`regressed` 兩筆，各自是 `{seed, item}`（`featured` 是 te-0121 seed 17，`regressed` 是 te-0243 seed 17）。匯出成 `cases/index.json` 的 `showcase`：比較 ID、split，與兩筆 `{seed, item_id}`。任一筆不在索引裡，或 `regressed` 那筆在該比較組與 seed 的狀態不是 `regressed`，就停止。
- 題數：`experiments.json` 每格加 `counts`，每個 run 一筆：`run`、`total`、`exact`、`valid`、`valid_not_exact`。由逐題的 `exact` 與 `valid` 旗標計數。比率由同一批逐題結果重算並與 `metrics.json` 比對，不一致時匯出已經停止，所以題數不另設停止條件，由測試確認題數與比率乘回題數一致。
- 白話名稱：`dashboard.yaml` 的 `plain_labels` 給每個實驗的每一格一個導覽層名稱，匯出成 `experiments.json` 每格的 `plain_label`。缺任何一格，或名稱含「LoRA」，匯出停止。深入分析照舊用 `cell_labels`。

**訓練題庫與導覽設定**

- `training-examples.json`：經 `read_split` 讀 `train`，每筆以既有的 `Record` 解析、completion 以 `Decision` 驗證，`gold` 是 `Call` 陣列。另存 `action_counts`（按動作）、`item_counts`（按題去重的分類）、`multi_action`（含多個動作的題數），都由資料計算。來源雜湊記進 `manifest.json`。
- `dashboard.yaml` 加 `guide`：`teaching`（訓練題號與短解釋 `note`）、`versions`（seed 對應名稱）、`shortcuts`（每筆題號與短標籤）、`examples`（每種動作一道訓練題號）。導覽的測試題、比較組與預選版本沿用 `showcase.featured`，退化例子沿用 `showcase.regressed`。
- 匯出成 `guide.json`：`teaching` 帶整筆訓練題（題號、原文、標準答案）與 `note`；`versions` 每筆 `seed`、`name`、`run`；`shortcuts` 每筆 `item_id`、`label`；`examples` 每筆 `action`、`item_id`。
- 停止條件：
  - 訓練題或例題不在 `train`，或例題的標準答案不含它代表的動作；
  - 版本名稱沒有涵蓋比較組候選端的每個 seed，或名稱重複；
  - 捷徑不是比較組的題目，或在 `showcase.featured` 的 seed 上沒有剛好涵蓋四種狀態；
  - 題號重複或清單為空。
- 錯誤訊息寫設定鍵與原因代碼，不印題目內容。

**摘要**

- `findings.yaml` 的文字用 `{ref}` 引用匯出資料的欄位（例如某比較某指標的 `observed_diff`）。文字本身出現數字就停止匯出；模型名稱等含數字的專有名詞列在白名單。
- 每則結論宣告方向；與區間判讀不符、或引用的比較沒有該指標，就停止。

**寫檔**

- JSON 以固定鍵順序、`ensure_ascii=False`、`allow_nan=False`、LF 寫出；不寫建置時間與絕對路徑。同一份輸入跑兩次要位元組一致（測試）。
- 只取代先前匯出的資料夾（有 `manifest.json`）；`--out` 指到其他已存在的資料夾就停止，不刪任何東西。
- `manifest.json` 記 schema 版本、匯出時的 commit 與工作目錄是否有未提交的變更、來源清單、輸出清單與雜湊、資料集雜湊、執行紀錄清單。`--root` 不是有 commit 的 git checkout 時停止。
- `--check` 在記憶體重建後與磁碟上的檔逐位元組比對。commit 與未提交變更兩欄取自磁碟上的 `manifest.json`：把匯出結果 commit 之後 HEAD 會前進，這兩欄本來就重現不了。磁碟上沒有或讀不懂 `manifest.json` 時，`manifest.json` 算不同。

### 2. 靜態儀表板

**資料邊界**

```mermaid
flowchart LR
    S[schema<br/>Zod .strict] --> C[contract<br/>oRPC 只推型別]
    C --> A[api<br/>讀取並驗證]
    A --> R[request<br/>唯一的 axios]
    A --> Q[queries<br/>TanStack Query]
    Q --> V[views 的 composable]
```

- `service/schema/`：每份匯出 JSON 一個 Zod schema，每個物件 `.strict()`。缺值型別 `{"missing": ...}` 與數字的聯集寫成一個共用的 schema。
- `service/contract/`：每份 JSON 一條 `oc.route({ method: 'GET', path }).output(schema)`；單題明細與執行紀錄的路由有 `input`（split 與題號、trace_id）。合約只拿來推型別，不用 oRPC 的 runtime client。
- `service/api/`：從合約取路徑，經 `request` 讀取，內容過 schema 才交出去；不合就丟合約錯誤，區塊顯示錯誤，不畫數字。其他層的型別一律從這裡 import。
- `service/request.ts`：唯一的 axios，只負責送出與把失敗正規化成 `AppError`；不建立 `AbortController`，取消由 Query 的 `signal` 傳入。
- `service/error.ts`：`AppError` 的來源分成 `http`、`network`、`contract`、`input`、`unknown`。取消不是錯誤，原樣丟出。
- 漂移測試：`tests/service/schema.spec.ts` 用 Zod 驗證 `public/data/` 的每個正式匯出檔與 `tests/fixtures/a`、`b` 的每個檔。

**型別**

- 資料的型別只從 schema 推：經合約推出，或用 `z.infer`。不手寫資料的 interface 與字串 union。
- 標籤表以 schema 的列舉為 key，例如 `Record<Metric, string>`，不用 `Record<string, string>`；少一個或多一個 key 就是型別錯誤。
- 有順序的清單（指標、動作、狀態）從 schema 的列舉取，不另外抄一份。
- 元件自己的 props 型別（只跟顯示有關的）留在元件裡。

**讀取與快取**

- `queries/query-client.ts`：`staleTime: Infinity`；只有 `network` 與 5xx 的 `http` 錯誤重試，最多兩次。
- `queries/keys.ts`：key 由函式產生，例如彙總檔以檔名、單題明細以資料集版本、split、題號。
- 清單、篩選、排序、計數只讀 `cases/index.json`；選取題目才啟用該題明細的 query，同題重複選取由快取回應（規格第 9 節的請求次數）。

**選取狀態**

- `composables/useSelection.ts`：以 `computed` 從 `route.query` 派生比較組、split、seed、狀態、題目（`item`）與其他篩選；query 先過一個 Zod schema，未給的欄位取 `dashboard.yaml` 匯出的預設值。複合的參數（例如矩陣格是 run、列、欄三段）由這個 schema 解析成物件，判斷式裡不再 `split` 字串，也不用 `!` 或 `as` 壓型別。
- 讀者的選擇用 `router.push`；不合法的組合顯示原因與重設按鈕，重設用 `router.replace`；已經一致就不動。
- 網址只放公開識別碼，邀請憑證不進 query。

**條件判斷**

- 篩選寫成以篩選名稱為 key 的對照表，每筆是一個判斷函式，再用 `every` 或 `some` 合起來；不寫一排 `if (開關 && !條件) return false`。early return 只留給函式開頭擋無效輸入的一兩行。
- 同樣的寫法也用在：依情況選一句錯誤訊息（對照表或 `find`）、把選取帶到另一個區塊（從對照表組出新的 query，不寫一串 `if (x.a) patch.a = x.a`）、依值的型別格式化（以型別為 key 的格式化表）。
- ESLint 開 `complexity` 規則，上限 5，一串分支的函式會被 lint 擋下。

**區塊**

- 每個區塊一個資料夾，`XxxSection.vue` 只接線：從 composable 拿資料、交給子元件。子元件只收 props、發 emit。
- 區塊之間的連動都經過 `useSelection`：點摘要結論、比較差值、矩陣格，都是改網址，再切到目標畫面。
- 圖表：`UChart` 的 `definition` 由區塊的 composable 組出；每張圖有資料表模式（`UTable`），表格與圖用同一份陣列。點與格子的鍵盤聚焦與提示由 TanStack Charts 提供。
- `components/SourceValue.vue`：畫面上的每個數值都經過它，顯示格式化後的值，聚焦或點選時用 `UPopover` 顯示 `file:path`、run、單位與分母，並帶 `data-ref` 屬性供測試比對。
- `format/`：百分比、pp、缺值文字；`formatValue` 收到清單時，只接受區間格式，清單的筆數要另外傳長度。
- 畫面只用 Nuxt UI 元件與 Tailwind class。`main.css` 只放 Tailwind 與 Nuxt UI 的引入和主題設定，不寫全域樣式；表單、表格、按鈕都用 Nuxt UI 的元件，不用原生標籤。
- 淺色與深色模式用 Nuxt UI 的 color mode；顏色語意照規格第 7 節，對應的 class 放在各區塊的 `constants.ts`。`constants.ts` 只放 class、版面尺寸與標籤。
- 可互動或有狀態的節點加 `data-test`。
- 即時判斷區在這一段只做「沒有邀請」「推論服務離線」兩種狀態；執行紀錄區在第三段接上資料。
- 畫面：`src/constants.ts` 的 `ScreenSchema` 列出五個畫面（`overview`、`examples`、`cases`、`results`、`analysis`），已完成的畫面與深入分析裡已完成的區塊只列在 `ShownScreenSchema`、`ShownSectionSchema` 各一處。`DashboardPage` 以 hash 查 `SCREEN_VIEWS` 只掛載一個畫面，少一個元件型別檢查就失敗。頂列導覽只列已完成的畫面；連到其他畫面或區塊的按鈕，經 `canShow` 判斷目標不在清單裡就不顯示。
- 換畫面：`show(screen, query)` 寫入 query 與 `#畫面`；`select` 與 `reset` 保留 hash。hash 改變後，在下一次畫面更新時捲到頂端、焦點移到畫面標題（`tabindex="-1"` 的 `h1`）。不等資料讀完、不量版面：一次只有一個畫面，標題就在頂端。刪除 `useHashScroll`。深入分析內的區塊目錄用 `scrollIntoView` 與焦點，不寫進 hash。
- 實驗導覽（`views/overview`）：讀 `guide.json` 與 `cases/index.json` 的 `showcase`。左卡是 `guide.teaching`；右卡是 `showcase.featured` 的題目明細，原始模型一列取比較組基準端，微調後一列取三個版本的 run，以 `Call` 陣列（排序後）比較是否相同。三份明細來自同一個題目明細檔，用既有的明細 query。標題以 `kind` 為 key 查表；判決的評語、顏色與分數以 `exact` 為 key 查表。整體結果列讀 `experiments.json` 的格與 `counts`。換題選單、退化案例列與下方的其他研究發現移出導覽。
- 訓練題庫（`views/examples`）：進入畫面才啟用 `training-examples.json` 的 query。網址 query 有 `example`、`category`、`q`、`page`、`against`（正在對照的測試題 key），由 `useSelection` 的 schema 解析；`example` 與 `page` 互斥，有 `example` 時由它在篩選後清單的位置算頁碼。篩選寫成以篩選名稱為 key 的判斷表，用 `every` 合起來。讀者翻頁、改搜尋或改分類時 `router.push` 新 query 並拿掉 `example`。標出的那一列在掛載後 `scrollIntoView` 並取得焦點。
- 逐題評分（`views/cases`）：題目由網址的 `item` 決定，比較組與 seed 取網址的 `cmp`、`seed`，沒給時用 `showcase` 的比較組與 `featured` 的 seed（`defaults` 留給 T007 的案例清單）。網址指定的題目不受篩選影響；沒指定時，在導覽那組取通過篩選的 `featured`，否則取通過篩選的第一題，依退化、改善、都錯、都對排序。
  - 上方：捷徑讀 `guide.shortcuts`；搜尋用 `ItemSwitcher`，目前題目不在篩選內時以索引的摘要顯示「摘要 · 不在目前篩選內」。
  - 題目區用 `sticky top-0`。版本按鈕讀 `guide.versions`，每顆的分數取索引該 run 的 `exact`；三個版本的動作不同時，列出三個 run 的 `normalized`。
  - 配對訓練題卡只在題目等於 `showcase.featured` 時顯示。
  - 兩欄與「這一分怎麼算」的名稱讀該格的 `plain_label`，不從 2×2 的列名推。
  - 「為什麼」那句由 `views/cases/composables/verdict.ts` 產生：句型表以配對規則為 key（`missed`、`extra`、`format_error`；其餘看 `different_fields` 是否含 `action`）；欄位表以 `Call` 的欄位名稱為 key，產生「應該是 X，模型填了 Y」，用 `CALL_JOINER` 接起來。
  - 技術明細用 `UCollapsible`，內含既有的檢查表、原始輸出、比較組與 run ID。檢查列沿用既有的表：語法失敗時，Schema、動作、參數三列回「未能判定」；Schema 失敗時，動作與參數兩列寫「無效輸出，視為零次呼叫」；整題完全命中列一律取索引的 `exact`；參數列只在動作相同的配對上判定。
  - 原始 JSON 以文字插值呈現，不用 `v-html`。結果區加 `aria-live="polite"`。導覽與評分共用的呼叫寫法、判決與格子名稱放在 `src/composables/decision.ts`。
- 混淆矩陣（`views/confusion`）：讀 `confusion.json`。左右的 run 取網址的 `left`、`right`，沒給時用 `default_left`、`default_right`；選單依資料集分組，名稱取該 run 第一個所屬格的 `plain_label` 與 seed，表頭再寫 2×2 的模型列名與解碼欄名。每格是按鈕，`data-ref` 指向該格 `decisions`，標籤寫出決策數與涉及題數。點一格寫入 `cell=run~列~欄`、`status=all`，比較組取左右兩個 run 構成的比較，沒有就取含該 run 的第一個比較，再捲到逐題案例。
- 逐題案例（`views/cases` 的 `CaseListSection`，深入分析畫面）：比較組、seed、狀態沒給時用 `cases/index.json` 的 `defaults`；`status=all` 拿掉預設狀態。篩選表在 `views/cases/composables/filters.ts`，逐題評分共用：狀態、子集、每個 seed 都退化、錯誤標籤（任一側）、標準動作、題型、矩陣格。狀態按鈕的題數取其他篩選之後的題目。點題目才讀明細，右側並排兩邊的判斷，「看這題怎麼評分」帶同樣的篩選開逐題評分並記下返回點。網址有 `subset` 時列出該子集每個 seed 兩邊的反問與完全命中題數。
- 整體結果（`views/comparison` 的 `#results` 畫面）：三個數字讀主比較的 `observed_diff`、兩端格的 `metrics` 平均與基準端的 `counts`；三條版本長條讀候選端每個 run 的 `counts` 與比率，名稱以 seed 查 `guide.versions`；「看同一題出現不同答案」連到主比較裡第一道候選端各版本 `exact` 不同的題目，並記下返回點。
  - 2×2 的列名取主比較那一欄的格的 `plain_label`，每格寫出「格式合規卻選錯」（`counts[*].valid_not_exact` 的範圍），所選比較的兩格著色；四個比較的名稱也用 `plain_label`。差值圖把比較名稱放在區間上方，x 軸範圍取各區間與零，名稱從圖的左緣起。
  - 條件以 `CONDITION_LABELS` 查白話名稱，只列表中的欄位；畫面上寫一句「只改了」哪些條件，完整清單、統計方法、原始報表、表格代號、逐類表與格式診斷收在可展開的「統計方法與實驗條件」。
- 進入與返回：進入評分或題庫的按鈕把目的地的 query 寫進網址，並記下當時的網址、捲動位置與按鈕（`useReturnPoint`）。「回到」`router.push` 回記下的網址，還原捲動並把焦點放回原按鈕。不用 `router.back()`：在評分裡換過版本後，上一頁不是原畫面。沒有記錄時（直接開分享連結）切到實驗導覽，焦點放在導覽的評分按鈕。
- 版面寬度、導覽與評分的顏色 class 放在各自的 `constants.ts`。
- 主題：`main.css` 的 `@theme` 定義靛藍色階、920 與 540 px 兩個斷點；Nuxt UI 的 `primary` 指向這組色階，深色模式沿用 Nuxt UI 的 color mode。

### 3. 防止硬編碼（規格 5.5）

- `scripts/check-hardcode.mjs` 用 TypeScript 與 `vue/compiler-sfc` 掃 `src/` 的 `.vue` 與 `.ts`：0 與 1 以外的數字常數、`x ?? 0` 與 `x || 0` 這類數值型備援、字串與樣板文字裡的數字（固定名詞如 `95%`、`Q4_K_M`、`2×2` 除外）、靜態屬性值裡的數字，都算違規，列出檔名、行號與內容。不掃的只有 `src/format/`、`src/service/schema/` 與各區塊的 `constants.ts`：它們放顯示精度、單位換算、資料形狀、版面尺寸與顏色 class。
- 畫面上的數值都經過 `SourceValue` 或帶 `data-ref` 的表格儲存格，標出 `file:path` 來源。
- `vite.config.ts` 的建置外掛：模組 id 落在 `dashboard/tests/` 就讓建置失敗。
- 資料替換測試：pytest 的 `tests/dashboard/fixture.py` 以兩批數值不同的合成 results 跑匯出，得到 `fixtures/a`、`fixtures/b`；同一份前端各載一次（mock 在 `service/api` 這層），逐欄比對畫面上 `data-ref` 的數字與各自的 JSON。缺值測試移除選用欄位，確認顯示缺值文字、沒有沿用上一批。
- `npm run build` = 靜態檢查 → ESLint → Prettier 檢查 → Vitest → `vite build` → `vue-tsc --build`；Docker 用同一個指令。型別檢查放在 `vite build` 之後，因為 Nuxt UI 的型別宣告檔只在 Vite 執行時產生（https://ui.nuxt.com/docs/getting-started/installation/vue）。

### 4. 執行紀錄

- `LlamaDecider`：沿用 `src/infer_llama.py` 的 `llama_server`、`decide`、`llama_schema`，模型是 `models/ft-q4_k_m.gguf`。
- `FakeTools` 加 `delays`（每個工具固定的模擬延遲秒數）。
- `build_graph(..., trace=None)`：`trace` 是 recorder；沒有傳就是什麼都不做的 recorder。節點、決策、工具嘗試、略過、暫停、恢復、結束七種事件在執行時寫出，時間用 `time.perf_counter` 相對開始的毫秒，分支以 tool call 的 key 識別。紀錄不改變決策、派送與回覆：同一組固定決策開關紀錄，節點順序、工具呼叫與回覆要相同（測試）。
- `scripts/record_traces.py`：每段依序試 `configs/traces.yaml` 的候選問題，直到出現目標行為；記錄試了幾題。四段都錄到才寫檔；某段錄不到就停下回報，不改用規則或手寫事件。
- 播放器：`views/playground/composables/useTracePlayer.ts` 只有目前的步數與是否播放兩個狀態；播放用瀏覽器的計時器每 800 ms 前進一步，到最後一步自動停，換一段紀錄或元件卸載時停下並回到第一步。開啟時停在第一步，不自動播放；事件清單一次全部列出。
- 即時判斷區在 gateway 之前只有兩種狀態：網址沒有邀請時是「需要邀請」，有邀請時是「推論服務離線」。gateway 那張卡改成由 session 查詢的結果派生（第 5 節）。

### 5. 即時判斷與 gateway

- Rust gateway（`gateway/`，axum）：提供靜態檔、`/invite/<token>`、`GET /api/session`、`POST /api/decide`。邀請連結照 `docs/experiment-design.md` 的存取控制表是 `/invite/<token>`：gateway 驗過後設 httpOnly cookie，303 導向 `/#analysis`；連結無效、撤銷、過期或同時使用已滿時，改設一個 60 秒的 httpOnly cookie 記下原因，由 `GET /api/session` 讀一次後清掉。設定檔（`gateway/config.example.json`）只存邀請碼的 SHA-256 與最後一天（台北時間）；master key 的 SHA-256 放環境變數 `ADL_MASTER_KEY_SHA256`。每組每天 200 次、同時 5 個工作階段、台北時間午夜重置，都在記憶體裡算；排隊上限、逾時、輸入長度上限由設定檔提供。
- 一輪輸入送一個請求（一側或兩側），先佔排隊名額，佔不到回 503、不計次；佔到才計一次。每個模型一次只跑一個請求（對應 llama-server 的 `-np 1`）。回應是 NDJSON：`accepted`（剩餘次數），每側 `queued`、`started`、`done` 或 `failed`（`timeout`、`offline`、`upstream`）。頁面關掉或逾時就丟掉上游請求並釋放名額。`online` 是至少一個模型的 `/health` 回 200；只有一個模型掛掉時，那一側單獨失敗並可重試。
- 前端：gateway 的兩條路由加進 `service/contract/`；`service/api/live.ts` 讀 session 與 NDJSON（axios 的 fetch adapter 以 stream 讀）；送出是 mutation，不重試；可用狀態是字串 union，由 session 查詢派生。兩側各自更新；需要反問的一側顯示缺少的資訊與補充欄，兩側都需要時共用一份補充；兩側對話不同時只寫「對話內容已不同」，不比較；被拒時保留輸入並顯示一句原因。
- system prompt、decoding schema 與取樣設定存在 `gateway/decision.json`，由 `src/prompts.py` 的 `SYSTEM_PROMPT` 與 `src/infer_llama.py` 的 `llama_schema()`、`SAMPLING` 匯出（指令寫在 `deploy/DEPLOY.md`）。`cargo test` 只檢查這個檔讀得進來；和 Python 端一致的 pytest 不在這張卡的範圍內。
- 日誌只記方法、路徑（不含 query；`/invite/<token>` 記成 `/invite/{token}`）、狀態碼、耗時。

### 6. Docker

- `docker-compose.yml`：gateway 一個服務（唯一對外的 port）、llama-server 兩個服務（`ghcr.io/ggml-org/llama.cpp:server-v1.2.0` 以 digest 鎖定，`-c 2048 -np 1 -t 2 --jinja --offline`，只接內部網路），模型檔唯讀掛載，非 root、`read_only`、`cap_drop: ALL`、`no-new-privileges`、`/health` healthcheck、`restart: unless-stopped`、日誌大小上限、CPU 與記憶體上限。
- `Dockerfile` 的 node 建置階段用 `engines` 範圍內的映像檔（`node:24-alpine`，24.24.0），以 digest 鎖定；Rust 階段 `rust:1.95-slim-bookworm`、執行階段 `gcr.io/distroless/cc-debian12:nonroot`，都以 digest 鎖定。建置只讀 `dashboard/` 與 `gateway/`（`deploy/Dockerfile.dockerignore`）。
- llama-server 映像檔是 llama.cpp build 13368（commit 7b923e60a），和結果用的 Windows 執行檔同一個 build。gateway 的執行階段沒有 shell 與 curl，不設 healthcheck；它不依賴兩個模型先起來，模型離線時靜態報告照常可用。
- gateway 的設定是 `deploy/gateway.config.json`（不進 git，範例是 `deploy/gateway.config.example.json`，沒有任何邀請），master key 的雜湊放 `deploy/.env`。對外的 port 預設只綁 `127.0.0.1:8080`。

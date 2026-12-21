# Research: 實驗儀表板

## Packages

| Need | Package | Version | License | Size | Dependency declared in | Called in |
|---|---|---|---|---|---|---|
| The page itself | vue | 3.5.47 | MIT | 2.65 MB | `nuxt-ui-templates/chat-vue@da02783:package.json:36` | `nuxt-ui-templates/chat-vue@da02783:src/main.ts:3`, `:13` |
| Build the page | vite, @vitejs/plugin-vue | 8.4.4, 6.1.1 | MIT | 2.61 MB, 80 KB (build only) | `nuxt-ui-templates/chat-vue@da02783:package.json:50`, `:43` | `nuxt-ui-templates/chat-vue@da02783:vite.config.ts:1`, `:3`, `:10`, `:17` |
| Components: side menu, tabs, selects, tables, popovers, slideover | @nuxt/ui | 4.13.3 | MIT | 3.06 MB | `nuxt-ui-templates/chat-vue@da02783:package.json:22` | `nuxt-ui-templates/chat-vue@da02783:src/main.ts:9`, `:23`; `vite.config.ts:7`, `:18` |
| Styling the components use | tailwindcss | 4.3.5 | MIT | 787 KB (build only) | `nuxt-ui-templates/chat-vue@da02783:package.json:34` | `nuxt-ui-templates/chat-vue@da02783:src/assets/css/main.css:1` |
| Charts: intervals with a zero line, loss curves, seed dots, the confusion heat table and the trace timeline, drawn as SVG with keyboard focus, through Nuxt UI's chart component | @tanstack/charts | 1.5.1 | MIT | 3.00 MB | `nuxt-ui-templates/dashboard-vue@abfe4e74024a:package.json:15` | `nuxt-ui-templates/dashboard-vue@abfe4e74024a:src/components/home/HomeChart.vue:59-62`; `nuxt/ui@422d015:src/runtime/components/Chart.vue:124`, `:507` |
| Build every icon the page names into the page, so it never asks the Iconify API | @iconify-json/lucide | 1.2.167 | ISC | 728 KB | `nuxt/ui@422d015:playgrounds/vue/package.json:23` | `nuxt/ui@422d015:playgrounds/vue/vite.config.ts:3`, `:9` |
| Comparison, split, seed, status, item and other filters in the address | vue-router | 5.7.5 | MIT | 1.63 MB | `nuxt-ui-templates/chat-vue@da02783:package.json:37` | `nuxt-ui-templates/chat-vue@da02783:src/main.ts:5`, `:16-19` |
| One schema per exported JSON file, every object strict, checked when the file is read | zod | 4.6.7 | MIT | 6.15 MB | `middleapi/orpc@26175d2:playgrounds/contract-first/package.json:23` | `middleapi/orpc@26175d2:playgrounds/contract-first/src/contract/sse.ts:2`, `:11` |
| The contract: one GET route per JSON file, with types inferred from it | @orpc/contract | 1.17.4 | MIT | 93 KB | `middleapi/orpc@26175d2:playgrounds/contract-first/package.json:13` | `middleapi/orpc@26175d2:playgrounds/contract-first/src/contract/sse.ts:1`, `:4-11` |
| The request module's one transport | axios | 1.22.0 | MIT | 2.30 MB | `vbenjs/vue-vben-admin@e726bc9:packages/effects/request/package.json:28` | `vbenjs/vue-vben-admin@e726bc9:packages/effects/request/src/request-client/request-client.ts:7`, `:76` |
| Exported data as server state: read once, cached, a case detail read when it is opened | @tanstack/vue-query | 5.108.8 | MIT | 1.72 MB | `middleapi/orpc@26175d2:playgrounds/nuxt/package.json:19` | `middleapi/orpc@26175d2:playgrounds/nuxt/app/plugins/vue-query.ts:10-23` |
| Copy a case link and the reproduce commands | @vueuse/core | 14.4.0 | MIT | 910 KB; the version Nuxt UI already depends on | `nuxt-ui-templates/chat-vue@da02783:package.json:26` | `nuxt-ui-templates/chat-vue@da02783:src/components/chat/ChatVisibility.vue:4`, `:18`, `:68` |
| Type-check the page | typescript, vue-tsc | 6.0.3, 3.4.3 | Apache-2.0, MIT | 23.2 MB, 9 KB (build only) | `nuxt-ui-templates/chat-vue@da02783:package.json:48`, `:53` | `nuxt-ui-templates/chat-vue@da02783:package.json:10` |
| TypeScript settings for Vue in the browser, and Node.js types for the build settings | @vue/tsconfig, @types/node | 0.9.1, 24.19.5 | MIT | 13 KB, 2.59 MB (build only) | `vuejs/create-vue@4a0464c:template/tsconfig/base/package.json:4`; `template/config/typescript/package.json:8` | `vuejs/create-vue@4a0464c:template/tsconfig/base/tsconfig.app.json:2`; `template/tsconfig/base/tsconfig.node.json:19` |
| Lint the page | eslint, eslint-plugin-vue, @vue/eslint-config-typescript (brings typescript-eslint), @eslint/js, globals, eslint-config-prettier | 10.17.0, 10.13.0, 14.9.0, 10.0.1, 17.15.0, 10.2.0 | MIT | 2.99 MB, 1.19 MB, 86 KB, 16 KB, 259 KB, 98 KB (dev only) | `vuejs/create-vue@4a0464c:template/linting/core/ts/package.json:3-5`; `template/linting/core/js/package.json:3`, `:6`; `template/linting/formatter/package.json:3` | `vuejs/create-vue@4a0464c:template/linting/core/ts/eslint.config.js.ejs:2`, `:13`; `template/linting/core/js/eslint.config.js.ejs:2`, `:19`; `template/linting/formatter/eslint.config.js.data.mjs:7-8` |
| Format the page | prettier | 3.10.3 | MIT | 11.5 MB (dev only) | `vuejs/core@7de9e41:package.json:97` | `vuejs/core@7de9e41:package.json:17-18` |
| Test the page's layers and views | vitest, happy-dom | 5.1.2, 21.0.4 | MIT | 2.90 MB, 9.19 MB (test only) | `vuejs/create-vue@4a0464c:template/config/vitest/package.json:11`; `nuxt/ui@422d015:package.json:225` | `vuejs/create-vue@4a0464c:template/config/vitest/src/components/__tests__/HelloWorld.spec.js:1`; `nuxt/ui@422d015:vitest.config.ts:48` |
| Gateway: routes for `/api` and `/invite/<token>`, and the request log layer | axum | 0.8.9 | MIT | 181 KB | `tokio-rs/axum@b04b298:examples/todos/Cargo.toml:8` | `tokio-rs/axum@b04b298:examples/print-request-response/src/main.rs:32` |
| Gateway: the async runtime, the per-model queue and the timeouts | tokio | 1.54.2 | MIT | 988 KB | `tokio-rs/axum@b04b298:examples/todos/Cargo.toml:10` | `tokio-rs/axum@b04b298:examples/reqwest-response/src/main.rs:36` |
| Gateway: serve the built page, with `index.html` for any other path | tower-http (fs) | 0.7.1 | MIT | 197 KB | `tokio-rs/axum@b04b298:examples/static-file-server/Cargo.toml:11` | `tokio-rs/axum@b04b298:examples/static-file-server/src/main.rs:55`, `:60` |
| Gateway: call the two llama-server services on the internal network | reqwest | 0.13.5 | MIT OR Apache-2.0 | 161 KB | `tokio-rs/axum@b04b298:examples/reqwest-response/Cargo.toml:9` | `tokio-rs/axum@b04b298:examples/reqwest-response/src/main.rs:54` |
| Gateway: stream each side's result as NDJSON lines | tokio-stream | 0.1.19 | MIT | 48 KB | `tokio-rs/axum@b04b298:examples/reqwest-response/Cargo.toml:11` | `tokio-rs/axum@b04b298:examples/reqwest-response/src/main.rs:71`, `:75` |
| Gateway: read the settings, the request and llama-server's reply | serde, serde_json | 1.0.230, 1.0.157 | MIT OR Apache-2.0 | 83 KB, 160 KB | `tokio-rs/axum@b04b298:examples/todos/Cargo.toml:9`; `examples/testing/Cargo.toml:12` | `tokio-rs/axum@b04b298:examples/todos/src/main.rs:24`; `examples/testing/src/main.rs:43` |
| Gateway: a random session id behind the httpOnly cookie | uuid (v4) | 1.29.3 | Apache-2.0 OR MIT | 70 KB | `tokio-rs/axum@b04b298:examples/todos/Cargo.toml:15` | `tokio-rs/axum@b04b298:examples/todos/src/main.rs:105` |
| Gateway: compare an invite with the SHA-256 the settings keep | sha2, hex | 0.11.3, 0.4.3 | MIT OR Apache-2.0 | 34 KB, 13 KB | `rust-lang/cargo@6467ce4:Cargo.toml:107`, `:63` | `rust-lang/cargo@6467ce4:crates/cargo-util/src/sha256.rs:14`, `:47` |
| Gateway tests: call the router without a socket and read the body | tower (util), http-body-util | 0.5.3, 0.1.5 | MIT | 110 KB, 19 KB (test only) | `tokio-rs/axum@b04b298:examples/testing/Cargo.toml:19`, `:9` | `tokio-rs/axum@b04b298:examples/testing/src/main.rs:74`, `:80` |
| Keep the README result tables in step with `src/report.py` | cogapp | 3.6.1 | MIT | dev only | `simonw/sqlite-utils@ede1f8f:pyproject.toml:38` | `simonw/sqlite-utils@ede1f8f:Justfile:21`, `:27`; `docs/cli-reference.rst:12` |

版本、授權與大小取自 npm registry（`npm view <package> version license dist.unpackedSize`），大小是解壓後的大小。TypeScript 照 chat-vue 範本用 6.x（`package.json:48` 是 `^6.0.3`），不用 7.x。@types/node 跟著 Node.js 24 用 24.x。每個行號都是在該 commit 的原始檔上確認過。

gateway 的 crate 版本、授權與大小取自 crates.io（`cargo info <crate>` 與 `https://crates.io/api/v1/crates/<crate>/<version>` 的 `crate_size`，壓縮後的大小）。

Python 端不加套件：匯出程式只用專案已有的 pydantic 與 PyYAML。

## Advisories

2026-12-18 以 GitHub Advisory Database API（`/advisories?ecosystem=npm&affects=<package>@<version>`）查詢，以下版本皆為 0 筆：vue 3.5.47、vite 8.4.4、@vitejs/plugin-vue 6.1.1、@nuxt/ui 4.13.3、tailwindcss 4.3.5、@tanstack/charts 1.5.1、@iconify-json/lucide 1.2.167、vue-router 5.7.5、zod 4.6.7、@orpc/contract 1.17.4、axios 1.22.0、@tanstack/vue-query 5.108.8、@vueuse/core 14.4.0、typescript 6.0.3、vue-tsc 3.4.3、@vue/tsconfig 0.9.1、@types/node 24.19.5、eslint 10.17.0、eslint-plugin-vue 10.13.0、@vue/eslint-config-typescript 14.9.0、@eslint/js 10.0.1、globals 17.15.0、eslint-config-prettier 10.2.0、prettier 3.10.3、vitest 5.1.2、happy-dom 21.0.4。

同日以 `/advisories?ecosystem=rust&affects=<crate>@<version>` 查詢 gateway 的 crate，以下版本皆為 0 筆：axum 0.8.9、tokio 1.54.2、tower-http 0.7.1、reqwest 0.13.5、tokio-stream 0.1.19、serde 1.0.230、serde_json 1.0.157、uuid 1.29.3、sha2 0.11.3、hex 0.4.3、tower 0.5.3、http-body-util 0.1.5（2026-12-20 查詢）。

安裝後以 `npm audit` 檢查整棵依賴樹，結果記在 T005 的回報。

先前的版本用過 @vue/test-utils 2.6.0，它經 js-beautify 帶進 glob 與 minimatch，`npm audit` 有 5 筆中度風險（GHSA-qxr8-q827-836c、GHSA-c6wh-w8c3-cv3g、GHSA-g3hv-75wg-m249、GHSA-c859-jr93-m5j4）。測試改用 Vue 的 `createApp` 掛載到 happy-dom，不裝這個套件。

## Decisions

- **Decision**: 前端分層照 schema → contract → api → request。每份匯出 JSON 有一個 Zod schema（每個物件 `.strict()`），是 oRPC 合約裡的一條 `GET` 路由；`service/api` 的函式從合約取路徑、型別從合約推，讀到的內容過 schema 才交出去；axios 只在 `service/request.ts` 出現。
  **Rationale**: 合約寫法同 `middleapi/orpc@26175d2:playgrounds/contract-first/src/contract/sse.ts:4-11`。靜態 JSON 也是外部資料：匯出程式改了欄位、或部署帶到舊檔，畫面要停在合約錯誤，不能畫出缺欄位的數字。`.strict()` 讓多出的欄位也算錯，Pydantic 端是 `extra="forbid"`，兩邊同樣嚴格。
  **Alternatives**: 由匯出程式的 JSON Schema 產生 TypeScript 型別（json-schema-to-typescript），只有型別，執行時不驗證，捨棄；這個做法連同匯出程式的 `schema` 子指令與 `dashboard/contract.schema.json` 一起刪除。
- **Decision**: 合約有 Pydantic 與 Zod 兩份，以測試擋漂移：Vitest 用 Zod 驗證 `dashboard/public/data/` 的正式匯出檔，以及兩批合成資料的每一個檔，任一檔不合就失敗。
  **Rationale**: 正式匯出檔與合成資料都由 Python 匯出程式寫出，Pydantic 改了而 Zod 沒跟上，這個測試就會紅；反過來，Zod 多要求一個欄位也會紅。
  **Alternatives**: 由一邊產生另一邊。Pydantic 轉 Zod 沒有生態上常見的工具，Zod 轉 Pydantic 會讓匯出程式依賴前端，捨棄。
- **Decision**: 讀取與快取交給 TanStack Query。彙總檔的 `staleTime` 是 `Infinity`；單題明細以資料集、split、題號為 key，點開才讀；key 由 `queries/keys.ts` 的函式產生。只有網路錯誤與 5xx 重試，最多兩次；合約錯誤不重試。
  **Rationale**: 規格第 9 節要求清單只請求一次 `cases/index.json`、篩選不請求明細、同題只請求一次，這正是 Query 以 key 快取的行為，不用自己寫快取。匯出檔在一次部署內不會變，所以不重新整理。
  **Alternatives**: 自己寫的 `Map` 快取，與 Query 重複，捨棄。
- **Decision**: 選取狀態放在網址 query，由 vue-router 讀寫；共用的 composable 以 `computed` 從 `route.query` 派生，讀者的選擇用 `router.push`，把不合法的值修正成合法值用 `router.replace`，已經一致就不動。只有一條路由。
  **Rationale**: 規格第 3 節要求分享網址、重新整理與上一頁都能還原選取；狀態只有一份，就是網址。vue-router 的用法同 `nuxt-ui-templates/chat-vue@da02783:src/main.ts:16-19`。
  **Alternatives**: 全域 `reactive` 物件加手動 `history.pushState` 與 `popstate`，網址與物件是兩份狀態，要自己同步，捨棄。
- **Decision**: 介面用 Nuxt UI 與 Tailwind；圖表用 Nuxt UI 的 `UChart`，透過 `definition` 傳入 TanStack Charts 的完整定義。
  **Rationale**: `UChart` 的 `definition` 參數接受完整的 TanStack Charts 定義（`nuxt/ui@422d015:src/runtime/components/Chart.vue:124`），區間圖、折線、散點、熱度表與時間軸都能用同一個元件畫。TanStack Charts 預設輸出 SVG，內建圖表名稱、鍵盤操作與焦點還原，規格第 7 節的鍵盤聚焦不用自己做。每張圖另有資料表模式，表格用 `UTable`，資料與圖共用同一份陣列。
  **Alternatives**: 自己用 Vue 元件畫 SVG，鍵盤、提示、縮放都要自己寫，捨棄。
- **Decision**: 頁面元件只收 props、發 emit，邏輯放 composable；一個區塊一個功能資料夾（`views/overview`、`comparison`、`confusion`、`training`、`resources`、`cases`、`playground`、`config`）。跨區塊共用的只有選取狀態的 composable 與顯示數值來源的元件，放在 `src/composables`、`src/components`。
  **Rationale**: 區塊之間的連動（摘要 → 案例、矩陣 → 案例、比較 → 案例）都經過網址，區塊之間不用互相 import。
  **Alternatives**: 一個 `sections/` 資料夾加多個頂層的共用模組，改一個區塊要跨多個檔，捨棄。
- **Decision**: 執行紀錄的播放器只有兩個狀態：目前的步數與是否播放；播放用瀏覽器的 `setInterval`，到最後一步自動停。
  **Rationale**: 規格第 4.8 節要求上一步、下一步、播放、暫停，開啟時不自動播放。「播完」就是步數等於最後一步，不需要另一個狀態；播放器的驗收是看畫面，不寫推進時間的測試。
  **Alternatives**: 狀態 union（`stopped`、`playing`、`ended`）加處理表與注入的計時器，是為了測試才有的結構，捨棄。
- **Decision**: 即時判斷的送出是 mutation，不重試；邀請狀態是字串 union，由 `GET /api/session` 的結果派生。邀請連結是 `/invite/<token>`，gateway 第一次收到時換成 httpOnly cookie，再導向乾淨網址 `/#analysis`。
  **Rationale**: 每次送出都會扣額度（規格第 6 節），自動重試會替讀者多扣；重試只在讀者按下時發生。連結形式照 `docs/experiment-design.md` 的存取控制表（「專屬連結 `/invite/<token>`，第一次開啟時換成 httpOnly cookie 並導向乾淨網址」）。用 fragment 的話，頁面的 hash 已經用來指定畫面，帶著憑證的 hash 會落到第一個畫面，即時判斷區不在那裡；gateway 的存取紀錄把這條路徑記成 `/invite/{token}`，不記憑證。
  **Alternatives**: 用 query 送出，失敗會自動重試，捨棄。
- **Decision**: `package.json` 的 `engines` 是 `^22.24.0 || ^24.24.0 || >=26.15.1`，Docker 建置用的 node 映像檔同樣在這個範圍內。
  **Rationale**: 2026-12-09 的安全更新修在 22.24.0、24.24.0、26.15.0（https://nodejs.org/en/blog/vulnerability/december-2026-security-releases）。另一篇公告說明 `JSON.parse()` 的記憶體損毀 CVE-2026-143945（Critical），影響 26.x 到 26.15.0，修正隨 2026-12-12 釋出的 26.15.1 發布，頁面最後更新於 2026-12-17；22.x 與 24.x 不受影響（https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability）。
  **Alternatives**: 沿用 `^22.18.0 || >=24.12.0`，會接受有漏洞的版本，捨棄。

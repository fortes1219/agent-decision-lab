# 研究與設計依據

起點為程式碼 `2d5f52e` 與 [匯出清單](../../dashboard/public/data/manifest.json) 的 `af93200`。前者更新 README、報表產生器及規格文字，後者識別公開資料。展示使用後者，無須重新推論。

## 證據與限制

1. [te-0121](../../dashboard/public/data/cases/test/te-0121.json) 的 prompt 和各 run 的 output、schema_ok 可以還原原始模型把「它」填入公司欄位的過程。對照 [評分](../../src/metrics.py) 和 [實驗匯出](../../dashboard/public/data/experiments.json) 的 B.counts。格式合規不保證動作與參數吻合。
2. 主比較固定右欄。觀測差使用 comparisons 的 observed_diff，重抽樣區間只反映換題的變異。D 的 std 另外列。C → D 的區間碰零。燈板按 [題號](../../dashboard/public/data/cases/index.json) 排序，直接取 runs.*.exact。退化只能確定[第二步改成追問時間](../../dashboard/public/data/cases/test/te-0243.json)，原因尚待對照實驗。
3. [補充問答](../../results/followup/report.md) 同時改動訓練、驗證與批次。單獨列出 still-missing。比較 [量化與 CPU](../../dashboard/public/data/resources.json) 時另標模型、執行緒與分母。檔案大小、記憶體與吞吐量分開解讀。
4. [接續片段](../../dashboard/public/data/traces/clarify-resume.json) 的 events 顯示 Agent 略過做過的動作，卻在收到「聯發科」後查股價。這是流程正常結束仍選錯工具的例子。延遲含模擬，回放依序顯示步驟，保留原始時間戳。
5. [逐頁講稿](../../slides/speaker.md) 可回查資料來源。[重建與驗證](../../slides/README.md) 比對公開匯出、實驗設定及結果雜湊。變更資料時先檢查案例和結論，避免只改顯示值。

## 視覺參考

- [Cinematic 3D Decks](https://github.com/Rayman0106/build-cinematic-3d-decks) 與 [F1 Economics](https://github.com/Rayman0106/f1-economics-3d-deck) 的說明把鏡頭連續性和可編輯文字分開處理。此處以同一台機構承接兩次決策，HTML 保留可讀文字。
- [Reaction Time](https://github.com/Rayman0106/reaction-time-math-3d-deck) 的研究型簡報結合實物、統計與附錄。這裡從一顆球切到逐題燈板，避免把平均數畫成一個 run。
- [Slidev + Three.js](https://github.com/Leone25/slidev-threejs) 可見全域畫布與頁碼控制。本案按頁掛接同一個 renderer，未啟用的頁面、講者模式與靜態備援保留 WebP。
- [The Watch](https://thewatch.60fps.fr/) 只取得載入頁，[VITON13](https://tarasovvitalii.com/demos/presentations/) 僅核對公開頁面說明。未採用這些作品的模型、程式或貼圖。金屬、玻璃與軌道均由本專案產生。

## Packages

Size 為安裝後該套件本身的 KiB，排除巢狀依賴。引用用來定位上游的使用方式，安裝版本以 [lockfile](../../slides/package-lock.json) 為準。

| Need | Package | Version | License | Size | Dependency declared in | Called in |
|---|---|---|---|---:|---|---|
| Deck and layout | @slidev/cli, @slidev/theme-default | 52.18.1, 0.25.0 | MIT | 267, 35 | `Leone25/slidev-threejs@0902a9cb:package.json:9`, `:10` | `Leone25/slidev-threejs@0902a9cb:package.json:4`, `Leone25/slidev-threejs@0902a9cb:slides.md:4` |
| Reactive controls | vue | 3.5.40 | MIT | 2452 | `slidevjs/slidev@d4f424fa:packages/client/package.json:57` | `slidevjs/slidev@d4f424fa:packages/client/internals/SlideWrapper.vue:5` |
| Production build | vite | 8.2.0 | MIT | 2273 | `slidevjs/slidev@d4f424fa:packages/slidev/package.json:127` | `slidevjs/slidev@d4f424fa:packages/slidev/node/commands/build.ts:63` |
| Geometry and rendering | three | 0.185.1 | MIT | 22630 | `Leone25/slidev-threejs@0902a9cb:package.json:14` | `Leone25/slidev-threejs@0902a9cb:animate.js:1` |
| Timeline | gsap | 3.15.0 | [Standard](https://gsap.com/standard-license/) | 6111 | `greensock/GSAP@5e6c35ff:package.json:2` | `greensock/GSAP@5e6c35ff:README.md:48` |
| Training config | yaml | 2.9.0 | ISC | 670 | `slidevjs/slidev@d4f424fa:packages/parser/package.json:40` | `slidevjs/slidev@d4f424fa:packages/parser/src/core.ts:3` |

另用 [Archivo](https://github.com/Omnibus-Type/Archivo) 的拉丁字型（@fontsource/archivo 5.3.0，OFL-1.1），中文使用系統黑體。TypeScript 5.9.3、vue-tsc 3.3.9、型別宣告及 Playwright 1.62.1 用於開發驗收。首屏只載入實際使用的字型檔。

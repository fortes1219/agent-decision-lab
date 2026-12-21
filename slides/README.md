# Agent Decision Lab · 互動簡報

**「它今天漲了多少？」** 原始模型把「它」當公司名稱。LoRA 微調後，模型會先追問。可是教它在使用者補充資訊後接續工作，又出現另一個問題。當使用者只回「我也忘了」，三個重訓版本都選擇查行情。

簡報從原始輸出和標準答案開始，展示如何計算整題命中率、誤選工具率與配對信賴區間，再用退化案例說明下一輪實驗該改什麼、怎麼判斷改善。

[逐頁講稿與證據](speaker.md) · [設計與資料來源](../specs/005-slides/research.md) · [本機驗收](../specs/005-slides/verification.md) · [English project overview](../README.md)

## 播放

主線 12 頁，預計 9 分 10 秒，保留 50 秒給現場操作。第 13–15 頁供問答。建議使用有繁體中文黑體的桌機瀏覽器，手機請轉橫向。簡報採 16:9，直向時會等比縮小。

從專案根目錄執行下列指令。已在 Node.js 24.24.0 測試。安裝依賴需網路，完成建置後即可離線播放。

```sh
cd slides
npm ci
npm run build
npm run preview
```

開啟終端機印出的本機網址。按 Ctrl+C 結束。若要帶到另一部已安裝 Node.js 的電腦，保留 `dist/` 和 `scripts/preview.mjs` 的相對位置，執行 `node scripts/preview.mjs`。無須模型、邀請、Gateway 或 Dashboard 服務。

## 現場操作

- 用左右方向鍵換頁。網址末尾加 `#/8` 可直達燈板，`#/presenter/8` 可看講者備註。講者畫面保留終態，主畫面播放動畫。
- 第 2、4、5、6 頁可重播。啟用「減少動態效果」、無 WebGL 或持續低幀率時，改用同一機構的靜態畫面。
- 第 8 頁先看甲、再切乙。每顆燈都保留題號。點擊燈或聚焦燈板後按方向鍵選題，Home、End 跳到頭尾，Esc 回到翻頁。左側顯示三次微調的平均，右側每次只顯示一版。
- 第 9 頁比較補充問答重訓前後的整體命中與誤選工具風險。按「看單輪退化」可對照甲與乙、丙的第二個動作。第 10 頁只看重訓後的單一版本，量化結果與 E1 分開解讀。
- 第 11 頁可選追問後接續、平行查詢、失敗重試、追問達上限。按播放或暫停。事件顯示原始時間，播放按步驟放慢。這些經挑選的預錄使用測試替身，含模擬延遲與錯誤。
- 第 12 頁球在轉盤前停住。點兩個出口或使用左側按鈕，對照重訓模型的實際選擇和標準答案。可直接改選或按「再選一次」。這裡結束主講。
- 有追問再進入第 13–15 頁。第 13 頁解釋指標分母，第 14 頁對照重訓結果、下一輪實驗與訓練設定。第 15 頁總結何時保留 JSON 限制，按「回到結語」回第 12 頁。

## 從原始預測重算

在已安裝專案 Python 相依套件的環境，從專案根目錄執行 `uv run --no-sync python -m slides.tests.verify_scores`。[檢查程式](tests/verify_scores.py) 用題號對齊公開匯出的標準答案與 `results/` 的原始預測，沿用 [src/metrics.py](../src/metrics.py) 重算各次執行的分數，以及簡報引用的七組配對區間。這項檢查不重新訓練或推論。

## 修改與驗證

`npm run dev` 啟動 Slidev。以 [talk.mjs](scripts/talk.mjs) 修改講稿，以 [TalkSlide.vue](components/TalkSlide.vue) 修改畫面。更新講稿或資料後執行 `npm run data` 再重新啟動。資料準備程式會比對 [公開匯出](../dashboard/public/data/manifest.json) 的雜湊，產生 Slidev 入口、前端資料與 [speaker.md](speaker.md)。請勿直接修改產生的檔案。

```sh
npm run check
npm run build
npm run qa
npm run proof
```

- `check` 執行 Vue 型別與資料測試。數值變更時，先回查實驗和口語結論，再更新驗收值。
- `qa` 與 `proof` 使用本機 Chrome、Edge 或 Playwright Chromium。可用 `CHROME_PATH` 指定瀏覽器。若都未安裝，可先執行 `npx playwright install chromium`。
- `qa` 啟動暫時的本機伺服器，在 `artifacts/measurements.json` 記錄正式版測量。`proof` 產生逐頁 PNG、`artifacts/overview.png` 與圖片式備援 `artifacts/Agent-Decision-Lab.pdf`。
- 修改 [機構](scene/machine.ts)、[材質](scene/materials.ts) 或[鏡位](scene/stage.ts) 後，用支援 WebGL 2 的瀏覽器執行 `npm run frames` 重繪八張 WebP，再重新建置、驗收。只改結尾時可執行 `npm run frames -- --ending`。

## 資產

Three.js 幾何與材質由本專案建立。拉丁字採用 Archivo，中文使用系統字型。字型和主要前端依賴的授權資訊隨建置輸出至 `dist/NOTICE.txt`。

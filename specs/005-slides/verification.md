# 本機驗收紀錄

程式起點 `2d5f52e`。資料匯出 `af93200`。依 [操作說明](../../slides/README.md) 在 Node.js 24.24.0 做乾淨安裝、正式建置及本機驗收。這些是單機實測，無真人試講或生產環境流量。

## 冷啟動與渲染

Chrome 159.0.8154.110 無頭模式，i7-12650H、32 GiB RAM、RTX 4070 Laptop GPU、ANGLE D3D11。1920 × 1080、DPR 1，關閉快取，設定下載 20 Mbps、上傳 8 Mbps、延遲 20 ms。首屏含 WebP、字型、Slidev 與頁面程式，獨立記錄動態載入的 3D 模組。自動化瀏覽器回報的資源大小含解壓後的內容，因此用本機伺服器實際發出的 Content-Length 加總，排除 HTTP 標頭。

| 項目 | 目標 | 本次結果 |
|---|---|---|
| 基礎首屏 | ≤ 500 KB | 379,245 bytes，含 111,632 bytes 封面 |
| 主要內容 | ≤ 1.5 秒 | 封面解碼 448 ms，首次內容繪製 604 ms |
| 首批 3D | ≤ 2 MB | 169,949 bytes，首次送交渲染 1,240 ms |
| 正式版目錄 | ≤ 10 MB | 3,280,379 bytes，未壓縮，另存的 PDF 和測試截圖未計入 |
| 桌機動畫 | 60 FPS | 第 2 頁約 140 次渲染／秒，封面 20 次 draw call |
| WebGL | 1 個 context | 反覆切換 4、5、6、12、1 共 20 次後仍為 1 個 |
| 低效能 | 30 FPS 或靜態 | 關閉 WebGL 及偏好減少動態效果時確認靜態可讀。未以實體低階機量測 |

開啟快取後做切頁測試。強制回收後的 JS heap 從 6,577 KiB 增至 7,811 KiB，包含首次掛載其他頁面。單次測量無法排除長時間記憶體成長。未量 GPU 記憶體。FPS 為呼叫 renderer 後的時間戳估算，未測螢幕實際呈現幀數。

## 檢查與限制

- `npm ci`、`npm run frames`、`npm run check`、`npm run build`、`npm run qa`、`npm run proof` 通過。Vue 型別檢查及 6 項測試含 390 個公開輸出、132 個設定與結果來源的雜湊，逐一比對 300 題和三個 run。
- 1920 × 1080 匯出 15 頁並檢視總覽。1366 × 768 和 390 × 844 逐頁檢查內容邊界、鍵盤選題、切換版本、預錄片段、重整與講者備註。測過重播、倒退、快速跳頁、context lost 與無 WebGL。未連外請求。390 px 直向畫面等比縮小，文字較小，建議橫向或另讀講稿。
- 根目錄執行 `uv run --no-sync cog -I . --check README.md README_tzh.md`、`uv run --no-sync python -m pytest tests/test_report.py -q -p no:cacheprovider`。雙語輸出一致，20 項通過。pytest-asyncio 提醒未指定預設 fixture loop scope。
- 本次驗證使用既有公開資料。未讀取原始資料集重新匯出，未執行 `src.dashboard.export --check`，未重訓、啟動真實推論或驗證多人容量。未跑全庫測試或遠端 CI。9 分 10 秒為講稿分配，實際講速待排練。
- 版面、數據及限制由作者 Fortes Huang 最終審閱。

# Feature Specification: LangGraph 決策 Agent（狀態機、對話記憶、反問與例外處理）

**Feature Branch**: `dev/rc-0.1.0`（feature 編號 003）
**Created**: 2026-12-17
**Status**: Draft

把決策模型接進一個可以實際對話的 agent。使用者問一句金融查詢，agent 先讓決策函式輸出 `Decision`，再依每個 tool call 執行對應的節點，最後組成回覆。資訊不足時，agent 停下來反問，等使用者回答後從原處接續。對話狀態存在 SQLite，關掉程序再打開，同一個對話可以繼續。工具都是假資料。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 依決策執行每一個 tool call (Priority: P1)

**對產品的用處**：模型的決策直接變成行動；一句話有多個要求時，每一個都有結果。

1. **Given** 決策是一個 `market_data`，**When** 執行，**Then** 呼叫行情工具一次，回覆含該公司的數字，並標明是假資料。
2. **Given** 決策是一個 `retrieve`，**When** 執行，**Then** 呼叫文件工具一次，回覆列出文件。`company` 為 null 時查整個市場。
3. **Given** 決策是 `out_of_scope`，**When** 執行，**Then** 不呼叫任何工具，回覆說明這個問題不在服務範圍。
4. **Given** 決策同時有 `market_data` 與 `retrieve`（複合意圖），**When** 執行，**Then** 兩個工具都被呼叫，回覆同時含兩個結果。

### User Story 2 - 反問後接續 (Priority: P1)

**對產品的用處**：資訊不足時不亂猜，問清楚再做。

1. **Given** 決策含 `clarify`，**When** 執行，**Then** 流程停下，回傳一個反問，列出缺少的項目（公司、期間、指標）。
2. **Given** 停在反問，**When** 使用者回答，**Then** 把回答併入問題，重新決策，並從反問處接續。
3. **Given** 決策同時有可執行的 tool call 與 `clarify`，**When** 執行，**Then** 先執行可執行的部分，再反問；回答後已執行過的 tool call 不再重複執行。
4. **Given** 已經反問 2 輪，決策仍然是 `clarify`，**When** 執行，**Then** 不再反問，結束這一輪並說明資訊不足。

### User Story 3 - 對話記憶 (Priority: P1)

**對產品的用處**：同一個對話可以中斷再接續，不同對話互不干擾。

1. **Given** 兩個不同的 `thread_id`，**When** 各自對話，**Then** 狀態互不影響。
2. **Given** 停在反問時關掉程序，**When** 用同一個 SQLite 檔與 `thread_id` 重新啟動並回答，**Then** 從反問處接續完成。
3. **Given** 同一個對話的下一個問題，**When** 執行，**Then** 上一輪的工具結果不會混進這一輪的回覆，對話歷史保留每一輪的問題與回覆。

### User Story 4 - 例外處理 (Priority: P1)

**對產品的用處**：工具或模型出錯時，使用者拿到明確的說明，流程不會當掉。

1. **Given** 工具暫時失敗，之後成功，**When** 執行，**Then** 依重試策略重試，回覆含成功的結果。
2. **Given** 工具每次都失敗，**When** 重試用完，**Then** 回覆說明哪一個查詢失敗；同一句話裡其他成功的 tool call 照常回覆。
3. **Given** 決策函式的輸出不能解析，或不符合 `Decision`，**When** 執行，**Then** 不呼叫任何工具，回覆說明無法理解這個問題。

### User Story 5 - 命令列對話 (Priority: P2)

**對產品的用處**：可以實際和 agent 對話，看到狀態機每一步做了什麼。

1. **Given** `uv run python -m src.agent.cli --thread demo`，**When** 輸入問題，**Then** 印出回覆或反問；停在反問時，下一行輸入就是回答。
2. **Given** 加上 `--model` 與 `--adapter`，**When** 啟動，**Then** 改用 `src/infer.py` 的模型做決策（需要 GPU）；不加時用規則式的示範決策函式。

### Edge Cases

- 決策裡 `clarify` 以外的 tool call 全部已經執行過：直接反問或回覆，不重複執行。
- 工具的錯誤分兩種：暫時性錯誤會重試；其他錯誤不重試，直接記為失敗。
- 反問的回答是空字串：照樣併入問題、計入一輪。

## Requirements *(mandatory)*

- **FR-001**: `src/agent/` 以 LangGraph `StateGraph` 實作，節點為 `decide`、`market_data`、`retrieve`、`clarify`、`out_of_scope`、`respond`。
- **FR-002**: `decide` 的輸出以 `src/schemas.py` 的 `Decision` 驗證，不另外定義決策格式。
- **FR-003**: 每個可執行的 tool call 以 `Send` 派給對應節點，同一步平行執行。
- **FR-004**: 反問用 LangGraph 的 `interrupt` 停下，以 `Command(resume=...)` 接續；最多 2 輪。
- **FR-005**: 對話狀態用 `langgraph-checkpoint-sqlite` 的 `SqliteSaver` 儲存，以 `thread_id` 區分對話。
- **FR-006**: 工具節點用 `RetryPolicy`，只對暫時性錯誤重試；重試用完由節點的 `error_handler` 記下失敗並繼續。
- **FR-007**: 決策函式與工具都由外部傳入：測試用假的決策函式與可設定失敗次數的假工具；實際使用時，決策函式包裝 `src/infer.py` 的模型。
- **FR-008**: 工具回傳的每一筆資料都標明是假資料。
- **FR-009**: 匯入 `src/agent/` 時關閉 LangSmith tracing；整個流程不連外網。

## Success Criteria *(mandatory)*

- **SC-001**: `uv run pytest tests/agent` 全部通過，涵蓋四類 action、複合意圖、反問後接續、重啟後接續、重試成功、重試用盡、輸出不合法、反問上限。
- **SC-002**: 封鎖所有對外連線時，匯入與跑完一輪對話仍然成功。
- **SC-003**: 不需要 GPU；測試不載入模型。

## Not done

- 多個 agent、長期記憶、真實行情 API、網頁介面。
- 用模型決策時的品質評估（屬於 E1）。

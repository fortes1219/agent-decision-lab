# Research: LangGraph 決策 Agent

## Packages

| Need | Package | Version | License | Size | Dependency declared in | Called in |
|---|---|---|---|---|---|---|
| State graph with Send, interrupt, RetryPolicy and node error handlers | langgraph | 1.3.4 | MIT | 0.28 MB wheel | `langchain-ai/langchain@aec2da59d76f20c20f295cbef4340d095f370dd2:libs/langchain_v1/pyproject.toml:28` | `langchain-ai/langchain@aec2da59d76f20c20f295cbef4340d095f370dd2:libs/langchain_v1/langchain/agents/factory.py:1260` |
| Persist conversation state per thread in SQLite | langgraph-checkpoint-sqlite | 3.2.0 | MIT | 0.04 MB wheel | `langchain-ai/deepagents@6521ce86f44d140e1037f1f5eabad7efa6342ebf:libs/code/pyproject.toml:33` | `langchain-ai/deepagents@6521ce86f44d140e1037f1f5eabad7efa6342ebf:libs/code/deepagents_code/sessions.py:1523` |

兩個套件放在預設群組：agent 只用 CPU，不需要 `train` 群組。版本、授權與大小取自 PyPI JSON API；每個行號都是在該 commit 的原始檔上以 `grep -n` 確認。

主要的間接依賴（同樣取自 PyPI）：langgraph-checkpoint 4.4.1、langgraph-prebuilt 1.1.3、langgraph-sdk 0.4.17、langchain-core 1.9.5、langsmith 0.17.0（以上 MIT）；aiosqlite 0.22.1（MIT）、sqlite-vec 0.1.9（MIT 或 Apache-2.0）、meteorjson 3.13.0（MPL-2.0 AND (Apache-2.0 OR MIT)）。MPL-2.0 是檔案層級的 copyleft，只約束修改 meteorjson 本身的檔案，不是 GPL / AGPL。

安裝後另外裝進來的間接依賴（授權取自已安裝套件的中繼資料）：jsonpatch 1.49、jsonpointer 3.12、uuid-utils 0.20.0、zstandard 0.26.0（以上 BSD-3-Clause）；langchain-protocol 0.0.22（MIT）；ormsgpack 1.13.1（Apache-2.0 或 MIT）；requests-toolbelt 1.0.0（Apache-2.0）。

## Advisories

2026-12-17 以 PyPI JSON API 的 `vulnerabilities` 欄位（資料來源為 OSV）查詢，以下版本皆為 0 筆：langgraph 1.3.4、langgraph-checkpoint-sqlite 3.2.0、langgraph-checkpoint 4.4.1、langgraph-prebuilt 1.1.3、langgraph-sdk 0.4.17、langchain-core 1.9.5、langsmith 0.17.0、aiosqlite 0.22.1、sqlite-vec 0.1.9、meteorjson 3.13.0；安裝後補查 jsonpatch 1.49、jsonpointer 3.12、langchain-protocol 0.0.22、ormsgpack 1.13.1、requests-toolbelt 1.0.0、uuid-utils 0.20.0、zstandard 0.26.0，同樣皆為 0 筆。

## Decisions

- **Decision**: 匯入 LangGraph 之前設定 `LANGSMITH_TRACING_V2=false` 與 `LANGSMITH_TRACING=false`。
  **Rationale**: LangSmith 只有在環境變數 `TRACING_V2` 或 `TRACING`（依序找 `LANGSMITH_`、`LANGCHAIN_` 前綴）為 `"true"` 時才會上傳 trace（langsmith 0.17.0 `langsmith/utils.py:119`、`:395`）。先看 `LANGSMITH_` 前綴，所以設成 `false` 會蓋過使用者環境裡的 `LANGCHAIN_TRACING_V2=true`。在 langgraph、langchain-core、langsmith 的原始碼中找不到匯入時的連線或 telemetry；OpenTelemetry 只在開啟 tracing 時才使用（`langsmith/client.py:321`）。測試會在封鎖所有 socket 連線的情況下跑完一輪對話。
  **Alternatives**: 只靠預設值，使用者環境若開了 tracing 就會上傳，捨棄。
- **Decision**: 工具節點用 `RetryPolicy(retry_on=TransientToolError)`，並以 `add_node(..., error_handler=...)` 處理重試用盡。
  **Rationale**: `add_node` 有 `retry_policy` 與 `error_handler` 參數（langgraph 1.3.4 `langgraph/graph/state.py:387`、`:389`）；error handler 以 `NodeError` 取得失敗的節點與例外（`langgraph/errors.py:191`），handler 本身失敗才會讓整個執行失敗（`state.py:305`）。預設的 `retry_on` 不重試 `ValueError`、`RuntimeError` 等程式錯誤（`langgraph/_internal/_retry.py:1`），我們只對自訂的暫時性錯誤重試，語意更明確。
  **Alternatives**: 在節點裡自己寫 try / 重試迴圈，等於重寫 RetryPolicy，捨棄。
- **Decision**: 可執行的 tool call 以 `Send(node, payload)` 派出，payload 帶這個 tool call 與它之後要去的節點；工具節點與 error handler 都回傳 `Command(update=..., goto=...)`。
  **Rationale**: error handler 拿到的是失敗 task 的輸入（`langgraph/pregel/_algo.py:1119` 以 `failed_task` 建立 handler task），對 `Send` 派出的 task 來說就是 payload；把下一站放在 payload 裡，成功與失敗走同一個路由，不必讓 handler 讀整個 state。
  **Alternatives**: 依序一個一個執行 tool call，狀態機多一個迴圈節點，也看不出平行派送，捨棄。
- **Decision**: 反問用 `interrupt(value)` 停下，使用者回答以 `Command(resume=answer)` 送回；`clarify` 節點在 `interrupt` 之前沒有副作用，接續時重跑不會重複做事。
  **Rationale**: langgraph 1.3.4 `langgraph/types.py:976` 的 `interrupt`；接續時節點從頭重跑，`interrupt` 回傳 resume 的值。
  **Alternatives**: 結束這一輪、下一句當成新問題，會失去「哪些已經執行過」的狀態，捨棄。
- **Decision**: 對話記憶用 `SqliteSaver`（同步版），以 `sqlite3.connect(path, check_same_thread=False)` 建立連線。
  **Rationale**: 呼叫端寫法同 `langchain-ai/deepagents@6521ce86f44d140e1037f1f5eabad7efa6342ebf:libs/code/deepagents_code/sessions.py:1523`；LangGraph 平行執行 `Send` 時會在別的執行緒寫入 checkpoint，連線要允許跨執行緒。
  **Alternatives**: `InMemorySaver`，關掉程序就消失，不符合重啟後接續，捨棄。

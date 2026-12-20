# Implementation Plan: LangGraph 決策 Agent

**Branch**: `dev/rc-0.1.0` | **Date**: 2026-12-17 | **Spec**: `specs/003-langgraph-agent/spec.md`

## Summary

用 LangGraph 的 `StateGraph` 把決策函式接成一個狀態機：`decide` 產生 `Decision`，可執行的 tool call 以 `Send` 平行派給工具節點，`clarify` 以 `interrupt` 停下等回答，`respond` 組成回覆。對話狀態存在 SQLite。決策函式與工具由外部傳入，測試全部在 CPU 上用假的決策函式與假工具。

## Technical Context

- **Language/Version**: Python ≥ 3.11
- **Primary Dependencies**：langgraph 1.3.4、langgraph-checkpoint-sqlite 3.2.0，放在預設群組（來源見 `research.md`）。用模型決策時另外需要 `train` 群組與 GPU。
- **Storage**：SQLite（LangGraph checkpoint），預設 `results/agent.sqlite`，不進 git。
- **Testing**：pytest，`tests/agent/`；不載入模型，不連外網。

## Worst-case scale

- 一輪對話：1 次決策、最多 8 個 tool call、最多 2 輪反問，所以最多 3 次決策。
- 重試：每個 tool call 最多 3 次嘗試，測試把重試間隔設為 0。

## Execution limits

- pytest 逾時 120 秒；`uv add`、`uv lock`、`uv sync` 一律單獨執行，逾時 300 秒。

## Constitution Check

- 原則 I：兩個新套件與主要的間接依賴都列在 `research.md`，附依賴與呼叫的出處、授權與 advisory 查詢結果；沒有 GPL / AGPL。
- 工作範圍：只做 `tasks.md` 的項目。

## Project Structure

```text
src/agent/
├── __init__.py     # 在匯入 LangGraph 之前關閉 LangSmith tracing
├── state.py        # AgentState 與 reducer
├── tools.py        # 假資料工具、TransientToolError
├── deciders.py     # 決策函式：示範用的規則、src/infer.py 的模型
├── graph.py        # build_graph：節點、Send、RetryPolicy、error handler、interrupt
└── cli.py          # 命令列對話
tests/agent/
├── test_graph.py   # 各條路徑、反問、重啟、重試、不合法輸出
└── test_offline.py # 封鎖連線時跑完一輪
```

## Design notes

**狀態機**

```mermaid
flowchart LR
  S([START]) --> D[decide]
  D -- 輸出不合法 --> R[respond]
  D -- Send，每個 tool call 一個 --> M[market_data]
  D -- Send --> T[retrieve]
  D -- Send --> O[out_of_scope]
  D -- 只有 clarify --> C[clarify]
  D -- 沒有要做的 --> R
  M --> N{{這一句有 clarify？}}
  T --> N
  O --> N
  N -- 有 --> C
  N -- 沒有 --> R
  C -- interrupt，使用者回答 --> D
  C -- 已反問 2 輪 --> R
  R --> E([END])
```

**狀態（`AgentState`）**

- `question`：這一輪的問題，反問的回答以「補充：」附加在後面。
- `calls`：最近一次合法決策的 tool call。
- `done`：這一輪已經執行過的 tool call（以正規化後的 key 比對），反問後重新決策時跳過。
- `results`：這一輪的工具結果，成功與失敗都記。
- `rounds`：這一輪已經反問幾次。
- `outcome`：`answered`、`invalid_output`、`gave_up`。
- `reply`：這一輪的回覆。
- `history`：每一輪的問題與回覆，跨輪累積。
- `done` 與 `results` 的 reducer：收到 `None` 清空，收到 list 就接在後面。每一輪開始時傳 `None`，上一輪的結果不會混進來。

**派送與例外**

- `decide` 回傳 `Command(goto=[Send(action, {"call": call, "then": next})...])`；`next` 是 `clarify` 或 `respond`，由這次決策有沒有 `clarify` 決定。
- `market_data` 與 `retrieve` 掛 `RetryPolicy(retry_on=TransientToolError, max_attempts=3)` 與 `error_handler`。handler 收到 `Send` 的 payload 與 `NodeError`，記下失敗，同樣走到 `then`。
- 工具丟出其他例外時不重試，同樣由 handler 記為失敗。
- 決策輸出以 `Decision.model_validate_json` 驗證，失敗就走 `respond`，`outcome` 為 `invalid_output`。

**反問**

- `clarify` 先檢查 `rounds`，已達 2 輪就以 `gave_up` 走 `respond`。
- 否則 `interrupt` 的值包含反問文字、缺少的項目，以及已經查到的結果，讓使用者先看到部分答案。
- `interrupt` 之前沒有副作用，接續時節點重跑不會重複做事。

**決策函式**

- 型別：`Callable[[str], str]`，輸入問題，回傳模型的原始輸出文字。
- 測試用的決策函式寫在 `tests/agent/test_graph.py`，依問題回傳預先寫好的輸出。
- `RuleDecider`：示範用的關鍵字規則，不是模型，回覆裡會標明。
- `ModelDecider`：用 `src/infer.py` 的 `greedy_model` 與 `generator`（預設開 constrained decoding），只在需要時載入 GPU 套件。

**不連外網**

- `src/agent/__init__.py` 在任何 LangGraph 匯入之前設定 `LANGSMITH_TRACING_V2=false`、`LANGSMITH_TRACING=false`。
- `tests/agent/test_offline.py` 在子程序裡把 `socket.socket.connect` 換成會丟例外的函式，再匯入並跑完一輪對話。

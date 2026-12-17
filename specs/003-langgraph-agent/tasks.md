# Tasks: LangGraph 決策 Agent

**Input**: `specs/003-langgraph-agent/` 的 spec.md、plan.md、research.md

每一項寫明對產品的用處、可改的檔與驗收指令。安裝與測試等 E1 跑完才做（安裝會改動虛擬環境）。清單做完就停。

## Phase 1: 程式（不需安裝即可撰寫）

- [x] T001 `src/agent/__init__.py`、`state.py`、`tools.py`、`deciders.py`、`graph.py`、`cli.py`。
  - 用處：可以實際對話的決策 agent，狀態機、記憶、反問與例外處理都在圖裡看得到。
- [x] T002 `tests/agent/test_graph.py`、`tests/agent/test_offline.py`。
  - 涵蓋：market_data、retrieve、out_of_scope、clarify 四條路；複合意圖；反問後接續；反問與工具並存時不重複執行；反問上限；關掉連線再開後接續；兩個 thread 互不影響；重試成功；重試用盡；非暫時性錯誤不重試；決策輸出不合法；封鎖連線時跑完一輪。

## Phase 2: 安裝與驗證（E1 跑完之後）

- [x] T003 `uv add --no-sync "langgraph>=1.3.4" "langgraph-checkpoint-sqlite>=3.2.0"`，再單獨執行 `uv sync --extra train`（保留 CUDA 版 torch）。`.gitignore` 加上 `*.sqlite`。
  - 驗收：`uv lock --check` 結束碼 0；`uv run pytest tests/agent` 全部通過；`uv run pytest` 全部通過。
- [x] T004 用 `uv run python -m src.agent.cli` 實際對話一次：一般查詢、複合意圖、反問後回答、關掉再開接續。
  - 驗收：每一步的輸出符合 spec 的 User Story 5。

## 之後再說

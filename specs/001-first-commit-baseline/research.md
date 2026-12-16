# Research: 第一次 commit 的基礎

## Packages

| Need | Package | Version | License | Size | Dependency declared in | Called in |
|---|---|---|---|---|---|---|
| Validate gold labels and model outputs; export JSON Schema | pydantic | 2.14.4 | MIT | 0.5 MB wheel + pydantic-core 2.50.5 ~2.3 MB | `vllm-project/vllm@2dfbac46ba14:requirements/common.txt:22` | `vllm-project/vllm@2dfbac46ba14:vllm/entrypoints/serve/engine/protocol.py:37` |
| Run the tests | pytest | 9.2.0 | MIT | 0.4 MB wheel | `huggingface/trl@4b085bd3f86c:pyproject.toml:86` | `huggingface/trl@4b085bd3f86c:tests/test_dpo_trainer.py:17` |

查核用的原始檔：

- https://raw.githubusercontent.com/vllm-project/vllm/2dfbac46ba149f3341c51ef029bc68f7ef9c9ede/requirements/common.txt
- https://raw.githubusercontent.com/vllm-project/vllm/2dfbac46ba149f3341c51ef029bc68f7ef9c9ede/vllm/entrypoints/serve/engine/protocol.py
- https://raw.githubusercontent.com/huggingface/trl/4b085bd3f86cbdac2f8ae266cda5f467ec366bfa/pyproject.toml
- https://raw.githubusercontent.com/huggingface/trl/4b085bd3f86cbdac2f8ae266cda5f467ec366bfa/tests/test_dpo_trainer.py

## Advisories

2026-12-17 以 https://api.osv.dev/v1/query 查詢：

- pydantic 2.14.4：0 筆
- pydantic-core 2.50.5：0 筆
- pytest 9.2.0：0 筆

## Decisions

- **Decision**: 決策 schema 用 Pydantic 的 discriminated union，以 `action` 為鑑別欄位。
  **Rationale**: 同一份定義可驗證資料、驗證模型輸出，並以 `model_json_schema()` 產生 constrained decoding 用的 JSON Schema。Pydantic 官方文件說明 discriminated union：https://docs.pydantic.dev/latest/concepts/unions/#discriminated-unions
  **Alternatives**: 手寫 JSON Schema 加 jsonschema 驗證，要維護兩份定義，捨棄。
- **Decision**: 頂層一律是 `tool_calls` 陣列，單一意圖為長度 1。
  **Rationale**: OpenAI 的 parallel function calling 中 `tool_calls` 永遠是陣列：https://community.openai.com/t/new-api-feature-disable-parallel-function-calling-via-parallel-tool-calls-false/805405 ；複合意圖的評測對應 BFCL 的 Parallel Multiple：https://huggingface.co/datasets/gorilla-llm/Berkeley-Function-Calling-Leaderboard
  **Alternatives**: 單一意圖與複合意圖用兩種格式，評分與解析要分兩套，捨棄。
- **Decision**: 近似重複用字元 5-gram Jaccard，門檻 0.6，自己用 Python 集合計算。
  **Rationale**: 規模只有數十萬對短句比對，計算是兩行集合運算；字元 n-gram 的 Jaccard 是資料去重的常見做法（datasketch 的 MinHash 是它的近似，文件：https://ekzhu.com/datasketch/minhash.html ）。這個規模不需要近似演算法，所以不引入套件。
  **Alternatives**: datasketch MinHash LSH，為大規模設計，這裡多一個依賴而沒有好處。

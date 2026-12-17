# Research: train / validation 資料、訓練與評測程式、含快速試跑的 Colab notebook

## Packages

| Need | Package | Version | License | Size | Dependency declared in | Called in |
|---|---|---|---|---|---|---|
| Read experiment config files | pyyaml | 6.0.5 | MIT | 0.8 MB wheel | `huggingface/trl@dd872e1bc0a1adae06d3629913d112ba23f679e2:pyproject.toml:41` | `huggingface/trl@dd872e1bc0a1adae06d3629913d112ba23f679e2:trl/scripts/utils.py:327` |
| Load and run the model on GPU (Colab only) | torch | 2.15.0 | Apache-2.0, BSD-3-Clause, MIT and other permissive licenses (PyPI license_expression) | 539 MB Linux wheel | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:pyproject.toml:40` | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:src/llamafactory/model/loader.py:20` |
| Model, tokenizer, chat template, generation | transformers | 5.27.1 | Apache-2.0 | 14 MB wheel | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:pyproject.toml:43` | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:src/llamafactory/model/loader.py:84` |
| SFTTrainer with completion-only loss | trl | 1.20.0 | Apache-2.0 | 1.3 MB wheel | `huggingface/alignment-handbook@53c11c328684f965162f41ff93185bb9e0448263:setup.py:69` | `huggingface/alignment-handbook@53c11c328684f965162f41ff93185bb9e0448263:scripts/sft.py:105` |
| LoRA adapters | peft | 0.22.0 | Apache-2.0 | 0.9 MB wheel | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:pyproject.toml:46` | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:src/llamafactory/model/adapter.py:281` |
| Dataset objects for SFTTrainer | datasets | 5.2.0 | Apache-2.0 | 0.6 MB wheel | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:pyproject.toml:44` | `hiyouga/LlamaFactory@6f0ec85c4aca070985c00aaf9f4984f6d84bc759:src/llamafactory/data/loader.py:131` |
| JSON Schema constrained decoding on transformers | outlines | 1.3.3 | Apache-2.0 | 0.1 MB wheel + outlines-core 0.2.14 2.3 MB | `pydantic/pydantic-ai@619639a87543eb7cc46d2b59e952b11be62f0b80:pydantic_ai_slim/pyproject.toml:92` | `pydantic/pydantic-ai@619639a87543eb7cc46d2b59e952b11be62f0b80:pydantic_ai_slim/pydantic_ai/models/outlines.py:144` |
| Wrap deterministic metrics as BaseMetric | deepeval | 2.9.3 | Apache-2.0 | 0.5 MB wheel | `confident-ai/deepteam@6c46c260803cc3e258bbccc0740f57c852dcd47b:pyproject.toml:13` | `confident-ai/deepteam@6c46c260803cc3e258bbccc0740f57c852dcd47b:deepteam/metrics/base_red_teaming_metric.py:7` |

pyyaml 在預設群組；其餘在 optional 群組 `train`，只在 Colab 安裝。版本、授權與大小取自 PyPI JSON API；每個行號都是在該 commit 的原始檔上以 `grep -n` 確認。

引用專案的限制：

- LlamaFactory 在該 commit 把 transformers、datasets、peft、trl 限制在比上表舊的版本；它證明這些套件被依賴與呼叫，不證明上表版本在它那裡可用。
- pydantic-ai 宣告 `outlines[transformers]>=1.0.0,<1.3.0`，用的是 1.x API（`from_transformers`、`JsonSchema`），但不含 1.3.x；之後的版本已移除 Outlines 支援。1.3.3 的用法以 Outlines 官方文件與原始碼為準（見 Decisions）。
- deepteam 的 metric 用 LLM 評分；確定性 metric 的寫法參考 deepeval 自己的 `ExactMatchMetric`：`confident-ai/deepeval@aefa74102d0f865919349aff45f8bc67bf97c98b:deepeval/metrics/exact_match/exact_match.py:18`。
- deepeval 用 2.9.3 而不是最新的 4.3.7：4.3.7 要求 `click<8.4`，datasets 5.2.0 與 transformers 5.27.1 經由 huggingface-hub 要求 `click>=8.4.2`，無法共存；`uv add` 在不指定下限時解出 2.9.3。2.9.3 在 GitHub 沒有對應的 tag，原始碼以 PyPI 的 wheel 查證：https://files.pythonhosted.org/packages/ca/7e/75a9cdf1308d8823d4265df98809677492c24b6d8ba7150a32091e2ca925/deepeval-2.9.3-py3-none-any.whl 。

## Advisories

2026-12-17 以 https://api.osv.dev/v1/query 查詢，以下版本皆為 0 筆：pyyaml 6.0.5、torch 2.15.0、transformers 5.27.1、trl 1.20.0、peft 0.22.0、datasets 5.2.0、outlines 1.3.3、outlines-core 0.2.14、deepeval 2.9.3。

## Decisions

- **Decision**: `company` 的 JSON Schema 改成只用一個整串比對的 `pattern`：`^[^\s"\\\x00-\x1f][^"\\\x00-\x1f]*$`，拿掉 `minLength`。
  **Rationale**: outlines-core 0.2.14 在字串同時有 `minLength` 或 `maxLength` 時會略過 `pattern`（`dottxt-ai/outlines-core@8466141a4d882572876d39563c9e6be372d918d3:src/json_schema/parsing.rs:381`），原本的 `\S` 在解碼時不生效，模型可以輸出只有空白的公司字串；只有 `pattern` 時，它把 pattern 當成整個字串內容（同檔 :405）。新 pattern 在 Pydantic 驗證與 Outlines 解碼兩邊意思相同：第一個字元不是空白，且整串不含引號、反斜線與控制字元。
  **Alternatives**: 保留 `minLength` 並在解碼後再驗一次，解碼時仍可能產生空白字串，捨棄。
- **Decision**: 訓練用 TRL 1.20.0 的 conversational prompt-completion 格式，`completion_only_loss=True`、`max_length` 由 train 的 token 長度決定。
  **Rationale**: SFTTrainer 對 prompt 與 prompt+completion 各套一次 chat template，以共同前綴長度建立 completion mask（`huggingface/trl@dd872e1bc0a1adae06d3629913d112ba23f679e2:trl/trainer/sft_trainer.py:1474`），labels 在資料準備階段依 mask 設為 -100（同檔 :1546），collator 只補齊長度（同檔 :93、:212）。所以遮罩測試要用 trainer 準備好的資料加上它的 collator 檢查 labels。conversational 資料不另加 EOS，completion 以 chat template 的 `<|im_end|>` 結尾（同檔 :1083）。
  **Alternatives**: 自行組 prompt 字串並寫 collator，等於重寫 TRL 已有的邏輯，捨棄。
- **Decision**: constrained decoding 用 `outlines.from_transformers` 加 `outlines.Generator(model, JsonSchema(decision_json_schema()))`，輸入用 `outlines.inputs.Chat` 傳入與訓練相同的訊息；空白用預設規則。
  **Rationale**: Outlines 1.3.3 的 transformers 用法（`dottxt-ai/outlines@3d251f8d758a01cfee4ddc99646886845dbd8c6d:docs/features/models/transformers.md:24`）；字串 prompt 會被包成單一 user 訊息（`dottxt-ai/outlines@3d251f8d758a01cfee4ddc99646886845dbd8c6d:src/outlines/models/transformers.py:135`），用 Chat 才能保留 system 訊息；預設空白規則是 `[ ]?`（`dottxt-ai/outlines-core@8466141a4d882572876d39563c9e6be372d918d3:src/json_schema/types.rs:17`），不會在 64 個 token 內塞滿空白。
  **Alternatives**: lm-format-enforcer，最後發版較舊，捨棄。
- **Decision**: Colab 不重裝 torch，在 Colab 自帶的 torch 上安裝 `uv.lock` 匯出的其他套件。
  **Rationale**: TRL 官方的 Colab notebook 都是在 Colab 自帶的 torch 上 pip install（`huggingface/trl@dd872e1bc0a1adae06d3629913d112ba23f679e2:examples/sft_qlora/sft_qlora.ipynb:71`）。實際使用的 torch 版本寫進 `env.json`。
  **Alternatives**: 照 lock 重裝 torch 與 CUDA 套件，下載數 GB 且可能與 Colab 的驅動不合，捨棄。
- **Decision**: DeepEval 只包一層 `BaseMetric`，匯入前設定 `DEEPEVAL_TELEMETRY_OPT_OUT=YES`，直接呼叫 `metric.measure()`。
  **Rationale**: 2.9.3 的 `BaseMetric` 要實作 `measure`、`a_measure`、`is_successful`（wheel 內 `deepeval/metrics/base_metric.py:33`、:37、:43），不呼叫 LLM 就不需要 API key。2.9.3 在匯入 telemetry 時，若沒有關閉，會初始化 sentry 與 posthog 並查詢公開 IP；只有 `DEEPEVAL_TELEMETRY_OPT_OUT` 等於 `YES` 才關閉（wheel 內 `deepeval/telemetry.py:57`），所以環境變數必須在匯入前設定。
  **Alternatives**: 呼叫 `evaluate()`，是否連線未查證，捨棄。
  **Alternatives**: 呼叫 `evaluate()`，是否連線未查證，捨棄。
- **Decision**: base model 用 Qwen/Qwen2.5-0.5B-Instruct，revision 固定為 `7ae557604adf67be50417f59c2c2f167def9a775`。
  **Rationale**: Apache-2.0；chat template 的 generation prompt 是 `<|im_start|>assistant\n`，`eos_token` 是 `<|im_end|>`（https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/resolve/7ae557604adf67be50417f59c2c2f167def9a775/tokenizer_config.json ）。固定 revision 讓重跑用到同一份權重與 template。
  **Alternatives**: 不固定 revision，模型更新後結果無法重現，捨棄。

## 未驗證

- Outlines 1.3.3 沒有限制 transformers 版本，與 transformers 5.x 是否相容沒有查證；Colab 的 GPU 測試是第一次驗證。

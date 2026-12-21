# Agent Decision Lab

[English](README.md) | 繁體中文 · **[開啟 Demo 站](https://decision-lab.akasa-lab.dev/)** · **[觀看互動簡報](https://fortes1219.github.io/agent-decision-lab/)** · **[在本機輸入自己的問題](#在本機啟動即時判斷)**

用 **LoRA 微調 Qwen2.5-0.5B-Instruct**，看金融助理何時會呼叫工具，何時會先追問使用者。

## 本機快速開始

**Qwen 會自動從 [Hugging Face](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) 下載。** 首次執行 [`src.infer`](src/infer.py) 或 [`src.train`](src/train.py) 時，程式會呼叫 `from_pretrained()`，下載[指定版本](configs/lora-0.5b.yaml)的模型權重和 tokenizer，之後重用本機快取。LoRA adapter 由訓練產生。

```sh
git clone https://github.com/fortes1219/agent-decision-lab.git
cd agent-decision-lab
```

以下操作都從專案根目錄開始，可直接選擇[執行 Qwen](#執行-qwen-並評分)、[自己出題](#在本機啟動即時判斷)或[只看儀表板（無須 GPU）](#只看實驗結果與重播)。

### 執行 Qwen 並評分

準備 Python 3.11～3.13、[uv](https://docs.astral.sh/uv/) 和 CUDA GPU。第一行會安裝相依套件、自動下載基礎模型並跑完 300 道測試題。第二行計算分數，無須先訓練。

```sh
uv run --extra train python -m src.infer --config configs/lora-0.5b.yaml --split test --results outputs --run-id quickstart
uv run --no-sync python -m src.evaluate --run outputs/quickstart --split test
```

在 `outputs/quickstart/` 查看逐題輸出 `predictions.jsonl` 和評分 `metrics.json`。要比較微調前後的差異，請看[完整 LoRA 訓練與評測](#用-cuda-gpu-重跑-e1)。

### 在本機啟動即時判斷

想自己出題，請用 Docker Compose 啟動 Gateway 和兩個 CPU 模型服務。Gateway 也會提供儀表板。已有兩個 GGUF 檔案可直接啟動，從零製作則需要先用 CUDA GPU 訓練重訓版的 LoRA adapter。

<details>
<summary><strong>展開完整指令，準備模型、建立本機邀請並啟動服務</strong></summary>

#### 1. 準備兩個模型

[Docker Compose 的兩個模型服務](deploy/docker-compose.yml) 都以 `--offline` 啟動。若本機已有 `models/base-q4_k_m.gguf` 和 `models/ft-q4_k_m.gguf`，可直接跳到[第 2 步](#2-啟動本機-demo)。

自行建立 GGUF 檔案需要 Python 3.11～3.13 和 [uv](https://docs.astral.sh/uv/)。將 [llama.cpp b13368](https://github.com/ggml-org/llama.cpp/releases/tag/b13368) 的原始碼放在 `tools/llama.cpp-b13368/`，執行檔放在 `tools/bin/`。

前兩行指令會用 CUDA GPU 訓練重訓版的 LoRA adapter，再將權重複製到指定位置。若 `results/train-fu-s17/adapter` 已有這份權重，可直接執行最後一行。[轉檔程式](scripts/to_gguf.py) 會在快取缺少基礎模型時自動下載，用 CPU 產生 GGUF 檔案，並更新 `results/gguf/files.json`。

```sh
uv run --extra train python -m src.train --config configs/lora-0.5b-followup.yaml --seed 17 --run-id train-fu-s17 --results outputs
uv run --no-sync python -c "from shutil import copytree; copytree('outputs/train-fu-s17/adapter', 'results/train-fu-s17/adapter')"
uv run --extra train python -m scripts.to_gguf
```

#### 2. 啟動本機 Demo

依照 [Docker Compose 說明的第 1、2 步](deploy/DEPLOY.md#1-write-the-settings)設定 [Gateway](gateway/src/routes.rs) 並建立本機邀請。保留邀請金鑰，再用 Docker Compose v2 執行以下指令。

```sh
docker compose -f deploy/docker-compose.yml up -d --build
docker compose -f deploy/docker-compose.yml ps
```

等兩個模型服務都顯示 `healthy`，將 `http://127.0.0.1:8080/invite/<key>` 中的 `<key>` 換成自己的邀請金鑰，用瀏覽器開啟。到「**即時判斷**」輸入問題，就能比較兩個模型的決策。用完後可[關閉服務](deploy/DEPLOY.md#stop)。

</details>

### 只看實驗結果與重播

用 [Node.js](https://nodejs.org/) 24.24.0 即可，無須 GPU 或邀請。`npm run dev` 只啟動儀表板，讀取專案隨附的結果，不會下載模型或載入 `outputs/quickstart/`。要從 Hugging Face 下載並執行 Qwen，請用上方的 [`src.infer` 指令](#執行-qwen-並評分)。

```sh
cd dashboard
npm ci
npm run dev
```

開啟 Vite 顯示的網址（通常是 <http://localhost:5173>）。點「**逐題評分**」對照模型決策與標準答案，或到「**即時判斷**」的「Agent 執行紀錄」按「**播放**」，看 Agent 如何追問、呼叫工具和重試。

線上 Demo 只有即時推論需要邀請。也可以[在本機播放互動簡報](#在本機播放互動簡報)，跟著[逐頁講稿](slides/speaker.md)看判分方式與重訓結果。

## 模型什麼時候該先追問？

**「它今天漲了多少？」** 這句話沒說是哪家公司。在[測試題 te-0121](dashboard/public/data/cases/test/te-0121.json) 中，原始模型把「它」填進公司欄位，選擇查行情。三個微調版本都選擇先追問公司。兩種答案都符合 JSON 格式，只有一種判斷正確。

如果已經限制模型輸出 JSON，微調還能帶來多少改善？

<!-- [[[cog
import cog
from src.report import readme_headline
cog.outl(readme_headline("zh"))
]]] -->
同樣限制 JSON 格式，兩組模型作答同一批 300 題。原始模型的整題完全命中率為 **18.33%**，三次 LoRA 微調後平均為 **81.89%**。觀測差值為 **+63.56 個百分點**（配對 bootstrap 的 95% 信賴區間為 +59.00 至 +68.78 個百分點）。
<!-- [[[end]]] -->

測試使用模型產生的繁體中文問題和一份零樣本提示詞。評測範圍是工具選擇與參數，沒有預測股價，也沒有衡量最終回覆的品質。

[E1 報表](results/e1/report.md) · [原始預測](results/e1-b/predictions.jsonl) · [查看退化案例](dashboard/public/data/cases/test/te-0243.json) · [儀表板資料](dashboard/public/data/manifest.json) · [建置說明](dashboard/README.md)

## 微調改善了什麼？

[主實驗 E1](configs/experiments/e1.yaml) 分別改變兩個條件，觀察套用 LoRA 與限制 JSON 格式各有什麼影響。四組共用[同一份提示詞](src/prompts.py)，都用 Transformers、FP16 和貪婪解碼，最多產生 64 個 token。

<!-- [[[cog
import cog
from src.report import readme_grid
cog.outl(readme_grid("zh"))
]]] -->
| 整題完全命中率 | 不限制格式 | 限制 JSON 格式 |
|---|---|---|
| 原始模型 | 0.67% | 18.33% |
| LoRA（平均值 ± 樣本標準差） | 81.56% ± 2.12 pp | 81.89% ± 2.12 pp |
<!-- [[[end]]] -->

原始模型在兩種格式條件下各跑一次。微調組用三個不同的隨機種子（seed 17、42、1234）各自從基礎模型開始訓練，再用同一批 adapter 測試兩種格式條件。表中的 ± 是三版之間的樣本標準差，單位為百分點（pp）。

<!-- [[[cog
import cog
from src.report import readme_counts
cog.outl(readme_counts("zh"))
]]] -->
限制 JSON 格式後，原始模型有 **287 題符合格式**，卻只有 **55 題整題答對**。三個微調版本作答同一批 300 題，依序答對 **242、253、242 題**。
<!-- [[[end]]] -->

**整題怎麼算答對？** 每個動作和正規化後的參數都要符合標準答案。順序可以交換，多做或漏做一步都會失分。無法解析或未通過格式驗證的輸出，一律視為沒有選擇任何動作。[評分程式](src/metrics.py) 會用 Unicode NFKC 統一公司名稱的字元形式、移除空白，並把追問時缺少的欄位當作集合比對。

**信賴區間怎麼看？** 主比較固定 JSON 格式限制（B → D），觀測差值由兩組尚未四捨五入的平均命中率相減。[報表](results/e1/report.md) 的「Difference」欄則列出 1,000 次配對重抽樣的平均差值。每次抽樣，所有版本都用同一批抽出的題目。信賴區間只反映題目抽樣的不確定性。

微調後再加上 JSON 格式限制（C → D），整題完全命中率還會提高嗎？這組比較的信賴區間碰到零，目前資料無法確認有改善，也無法證明兩種做法等效。

### 哪些題反而退步？

在 [te-0243](dashboard/public/data/cases/test/te-0243.json) 中，使用者要看中保科的年報和新保的即時股價。原始模型兩個動作都選對。微調版 seed 17 找對了年報，第二個動作卻改成追問時間。另兩版都答對。從輸出可以確認哪一步改變，退化原因仍待驗證。

下表只看 **LoRA 加上 JSON 格式限制、seed 17** 的結果。每列是標準動作，每欄是模型選的動作。一題可能包含多個動作。落在對角線代表動作選對，參數仍可能填錯。

<!-- [[[cog
import cog
from src.report import readme_confusion
cog.outl(readme_confusion("zh"))
]]] -->
| 標準答案 \ 輸出 | market_data | retrieve | clarify | out_of_scope | missed | format_error |
|---|---|---|---|---|---|---|
| market_data | 119 | 3 | 6 | 0 | 2 | 1 |
| retrieve | 0 | 113 | 0 | 0 | 1 | 0 |
| clarify | 5 | 6 | 66 | 3 | 0 | 0 |
| out_of_scope | 1 | 3 | 3 | 47 | 5 | 1 |
| extra | 0 | 1 | 0 | 0 |  |  |
<!-- [[[end]]] -->

`missed` 代表漏做，`extra` 代表多做。若輸出格式不合格，該題的每個標準動作都計入 `format_error`。可從[混淆矩陣](dashboard/public/data/confusion.json)和[題目索引](dashboard/public/data/cases/index.json)回查個別案例。

## 任務與資料

模型讀取一則訊息，輸出 `{"tool_calls": [...]}`，包含 1 到 8 個不重複的動作。同一題裡，有些要求可以直接處理，有些需要先追問。

| 動作 | 使用時機 | 參數 |
|---|---|---|
| `market_data` | 查個股股價、成交量或漲跌 | `company`、`field` |
| `retrieve` | 找財報、新聞或研究報告 | `doc_type`、`company`（市場或產業查詢可為 `null`） |
| `clarify` | 缺少處理問題所需的資訊 | `missing` 列出缺少的 `company`、`time_range` 或 `metric` |
| `out_of_scope` | 拒絕超出範圍的要求，例如預測漲跌或提供買賣建議 | 無 |

[同一組 Pydantic 模型](src/schemas.py) 負責驗證標註和預測，並產生 Outlines 使用的 JSON Schema。[標註指南](datasets/LABELING.md) 說明如何處理語意不明和多重要求。[DeepEval](src/deepeval_metrics.py) 沿用同一套評分函式逐題計算。若各題的分母不同，整體指標以 `metrics.json` 的彙總結果為準。

| E1 資料集 | 題數 | 產生模型 | 用途 |
|---|---:|---|---|
| [訓練集](datasets/train.jsonl) | 500 | Claude Opus 5.5 | 學習如何選擇下一步 |
| [驗證集](datasets/validation.jsonl) | 100 | Claude Opus 5.5 | 選擇 checkpoint |
| [測試集](datasets/test.jsonl) | 300 | Claude Fable 5.2 | 評估未參與訓練的題目 |

訓練集和測試集各自使用獨立的模板與生成提示詞，同一群組只出現在一個資料集。[凍結前檢查](scripts/check_test_freeze.py) 用連續五個字元的片段比對近似題目。[讀取程式](src/split.py) 在評測前先確認測試檔的 SHA-256 與凍結紀錄相符。

評測結果出來後，我一人[逐題複核了單輪測試集](datasets/generation/test/REVIEW.md)，沒有修改任何一題。訓練、驗證、補充問答與示範題均未經人工複核。這些結果能否延伸到真實使用者的提問，還需要另外驗證。

### 訓練與 checkpoint 選擇

[E1 設定檔](configs/lora-0.5b.yaml) 固定了基礎模型版本。LoRA 保留原本的權重，在注意力層與前饋網路的投影矩陣上學習低秩增量（rank 16、alpha 32、dropout 0.05）。[訓練程式](src/train.py) 用 TRL 和 PEFT 跑三個 epoch，等效批次大小為 8，學習率為 0.0002。只有模型應輸出的部分參與 loss 計算。

<!-- [[[cog
import cog
from src.report import readme_loss
cog.outl(readme_loss("zh"))
]]] -->
```mermaid
xychart-beta
    title "訓練 loss，seed 17（驗證 loss 最低 0.0077，在第 120 步）"
    x-axis "步數" 5 --> 185
    y-axis "loss"
    line [0.2545, 0.1372, 0.0854, 0.0840, 0.1065, 0.0689, 0.0564, 0.0424, 0.0292, 0.0456, 0.0477, 0.0318, 0.0245, 0.0071, 0.0267, 0.0119, 0.0223, 0.0232, 0.0227, 0.0190, 0.0082, 0.0085, 0.0049, 0.0197, 0.0053, 0.0062, 0.0029, 0.0038, 0.0055, 0.0034, 0.0031, 0.0029, 0.0013, 0.0023, 0.0011, 0.0033, 0.0014]
```
<!-- [[[end]]] -->

曲線顯示訓練 loss。每次訓練都選驗證 loss 最低的 checkpoint，再另外評測決策是否正確。[Seed 17 的執行紀錄](results/train-s17/env.json) 包含 GPU、長度上限、截斷筆數與選用的 checkpoint。

## 使用者補充資訊後，模型能接著處理嗎？

使用者回答追問後，模型還要判斷資訊是否已經足夠，或是需要再問一次。

<!-- [[[cog
import cog
from src.report import readme_followup
cog.outl(readme_followup("zh"))
]]] -->
在 76 道補充問答中，重訓後的平均整題完全命中率從 **16.67% 提升到 83.33%**。但在補充後仍需追問的 9 題中，重訓前各版答對 **6 題**，重訓後答對 **4–5 題**。
<!-- [[[end]]] -->

[重訓](configs/lora-0.5b-followup.yaml) 同時改了訓練集、驗證集與批次設定，無法把[補充問答的改善](results/followup/report.md)全部歸因於新增教材。[單輪退化檢查](results/followup-regression/report.md) 則用原來的測試集，追蹤哪些題目由對變錯。

[LangGraph Agent](src/agent/graph.py) 能平行處理獨立的查詢，遇到缺少的資訊會暫停，等使用者回答後接續工作，跳過已完成的動作。每輪最多追問兩次。工具暫時失敗時，包含首次呼叫在內最多嘗試三次。[預錄案例](results/agent-traces/) 由模型做決策，工具使用測試替身，部分延遲與錯誤事先安排。片段經過挑選，只用來說明流程，不能用來估計成功率。

## 在本機播放互動簡報

另開終端機，從專案根目錄啟動 [Slidev 簡報](slides/README.md)，再開啟終端機顯示的網址。第 8 頁每顆燈代表一道測試題，切換訓練版本就能看到哪些判斷改變。第 11 頁的預錄展示 Agent 如何接續工作、跳過已完成的查詢，卻在下一步選錯工具。

```sh
cd slides
npm ci
npm run build
npm run preview
```

## 用 CUDA GPU 重跑 E1

需要 Python 3.11～3.13 和 [uv](https://docs.astral.sh/uv/)。這批結果在 RTX 4070 Laptop GPU 上取得。[訓練筆記本](notebooks/train.ipynb) 另提供 Colab GPU 的流程，包含小規模試跑和完整 E1 實驗。

[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/fortes1219/agent-decision-lab/blob/master/notebooks/train.ipynb)

**基礎模型會自動下載。** `uv sync --extra train` 只安裝相依套件。依照下方順序執行時，`score e1-a` 會呼叫 [`src.infer`](src/infer.py)，首次載入 Qwen2.5-0.5B-Instruct。若直接執行 [`src.train`](src/train.py) 開始訓練，也會載入同一個模型。兩者都會依照[設定檔指定的版本](configs/lora-0.5b.yaml)，連線到 Hugging Face 自動下載缺少的模型權重與 tokenizer 檔案，之後重用[本機快取](https://huggingface.co/docs/transformers/en/installation#cache-directory)。

**請使用新的輸出目錄。** LoRA adapter 由訓練程式產生。Git 收錄了執行完成的紀錄，沒有收錄 adapter 權重。訓練與推論程式讀到 `env.json` 中已完成的階段就會跳過。在 Colab 執行前，將 `BRANCH` 設為要重現的分支，並將 `RESULTS` 指向專案外的新目錄。只有續跑同一次實驗時才沿用目錄。

以下 Bash 指令從專案根目錄執行，包含三次訓練與八次推論。新結果寫入 `outputs/e1-reproduction`，保留原先發布的資料。

```bash
set -e
uv sync --extra train
out=outputs/e1-reproduction
config=configs/lora-0.5b.yaml

score() {
  local run="$1"
  shift
  uv run --no-sync python -m src.infer --config "$config" --split test \
    --results "$out" --run-id "$run" "$@"
  uv run --no-sync python -m src.evaluate --run "$out/$run" --split test
}

score e1-a
score e1-b --constrained
for seed in 17 42 1234; do
  uv run --no-sync python -m src.train --config "$config" --seed "$seed" \
    --results "$out" --run-id "train-s$seed"
  adapter="$out/train-s$seed/adapter"
  score "e1-c-s$seed" --adapter "$adapter"
  score "e1-d-s$seed" --adapter "$adapter" --constrained
done
uv run --no-sync python -m src.report --config configs/experiments/e1.yaml --results "$out"
```

完整報表在 `outputs/e1-reproduction/e1/report.md`。目前只測過一份零樣本提示詞，尚未和 few-shot 提示或更大的模型做同條件比較。

## 即時判斷比較的是哪兩個模型？

線上試玩使用原始模型和**重訓版 seed 17**，兩邊都透過 llama.cpp 執行 Q4_K_M。即時畫面只呈現模型的判斷。E1 的三版平均分數僅適用於主實驗。

<!-- [[[cog
import cog
from src.report import readme_quantization
cog.outl(readme_quantization("zh"))
]]] -->
重訓版 seed 17 在同一批 300 道單輪題上，F16 答對 **236 題**，Q4_K_M 答對 **235 題**。GGUF 檔案從 **948 MiB 縮小到 379 MiB**。
<!-- [[[end]]] -->

[量化實驗](results/e6a/report.md) 只涵蓋一個 adapter，無法證明量化前後等效。[CPU 延遲](results/q-speed/speed.md) 在筆電上逐題量測，首題之後重用系統提示詞快取。

## 核對公開結果與 README

在專案根目錄執行以下檢查。這些指令會讀取已提交的 `results/` 和儀表板匯出檔，與另存的重現結果分開。

```sh
uv sync
uv run --no-sync python -m pytest tests/test_report.py -q
uv run --no-sync python -m src.dashboard.export --check
uv run --no-sync cog -I . --check README.md README_tzh.md
```

確定要更新公開結果時，先匯出儀表板資料，再重新產生兩份 README 的標記區塊。以下指令會覆寫這些內容。

```sh
uv run --no-sync python -m src.dashboard.export
uv run --no-sync cog -I . -r README.md README_tzh.md
uv run --no-sync cog -I . --check README.md README_tzh.md
```

## 授權

[MIT](LICENSE)

# Agent Decision Lab

English | [繁體中文](README_tzh.md)

- **[Explore the demo](https://decision-lab.akasa-lab.dev/)** — Compare each model’s tool choices and arguments with the reference answers. You only need an invitation to try your own questions live.
- **[View the interactive slides](https://fortes1219.github.io/agent-decision-lab/)** — See how I scored each decision and where the retrained model still chose a tool when it should have asked for clarification. The slides and [speaker notes](slides/speaker.md) are in Traditional Chinese.

**“How much did it go up today?”** The question names no company. In [case te-0121](dashboard/public/data/cases/test/te-0121.json), the base model put the pronoun “it” (它) in the company field and requested a quote. All three fine-tuned models asked which company the user meant. Both decisions passed the JSON schema.

I fine-tuned **Qwen2.5-0.5B-Instruct** with **LoRA** to choose the next action for a financial assistant. The experiment asks how much fine-tuning helps when the decoder already constrains the output to JSON.

<!-- [[[cog
import cog
from src.report import readme_headline
cog.outl(readme_headline("en"))
]]] -->
With the same JSON constraint on all 300 test questions, **exact match rose from 18.33% to 81.89%** on average across three LoRA training runs. The observed gain was **+63.56 percentage points** (95% paired bootstrap CI, +59.00 to +68.78 points).
<!-- [[[end]]] -->

The test uses synthetic questions in Traditional Chinese and one zero-shot prompt. It measures tool selection and arguments. The model makes no stock forecasts, and the experiment does not evaluate the assistant's final answer.

[E1 report](results/e1/report.md) · [Inspect a regression](dashboard/public/data/cases/test/te-0243.json) · [Run the dashboard locally](dashboard/README.md)

## What changed with fine-tuning?

[Experiment E1](configs/experiments/e1.yaml) tests the base model and the LoRA adapters with and without JSON constraints. All four conditions use the [same prompt](src/prompts.py), Transformers in FP16, greedy decoding and a 64-token output limit.

<!-- [[[cog
import cog
from src.report import readme_grid
cog.outl(readme_grid("en"))
]]] -->
| Exact match per question | Unconstrained | JSON-constrained |
|---|---|---|
| Base model | 0.67% | 18.33% |
| LoRA (mean ± sample SD) | 81.56% ± 2.12 pp | 81.89% ± 2.12 pp |
<!-- [[[end]]] -->

I ran each base condition once and trained three LoRA adapters independently (seeds 17, 42 and 1234). Each adapter ran with and without constraints. The ± values show variation across seeds in percentage points (pp).

<!-- [[[cog
import cog
from src.report import readme_counts
cog.outl(readme_counts("en"))
]]] -->
With JSON constraints, the base model produced **287 schema-valid outputs**. Only **55** matched the reference in full. The three LoRA runs answered **242, 253 and 242** of the same 300 questions correctly, in seed order.
<!-- [[[end]]] -->

**How a question earns a point.** Every action and argument must match the reference after normalization. Order can change. A missing or extra call loses the point. An invalid output counts as zero calls. [The scorer](src/metrics.py) normalizes company names with Unicode NFKC, removes whitespace and treats missing fields as a set.

**How to read the interval.** The primary comparison holds JSON constraints fixed (B → D). The observed gain is the difference between the unrounded cell means. The [report](results/e1/report.md) labels the mean over 1,000 paired bootstrap resamples as “Difference.” Each resample uses the same questions across all runs. The interval captures question sampling only.

Does adding a JSON constraint still help after fine-tuning (C → D)? The interval for exact match touches zero. These results establish neither a gain nor equivalence.

### Where the model regressed

In [te-0243](dashboard/public/data/cases/test/te-0243.json), the user requested an annual report for 中保科 and the current price of 新保. The base model got both calls right. The seed 17 adapter selected the report but asked for a time range instead of looking up the current price. The other two adapters got both calls right. The outputs show what changed. They do not establish why.

The matrix below covers **LoRA with JSON constraints, seed 17**. Rows are expected actions and columns are predicted actions. One question can contribute several calls. A diagonal entry means the action matched, even if an argument was wrong.

<!-- [[[cog
import cog
from src.report import readme_confusion
cog.outl(readme_confusion("en"))
]]] -->
| Gold \ output | market_data | retrieve | clarify | out_of_scope | missed | format_error |
|---|---|---|---|---|---|---|
| market_data | 119 | 3 | 6 | 0 | 2 | 1 |
| retrieve | 0 | 113 | 0 | 0 | 1 | 0 |
| clarify | 5 | 6 | 66 | 3 | 0 | 0 |
| out_of_scope | 1 | 3 | 3 | 47 | 5 | 1 |
| extra | 0 | 1 | 0 | 0 |  |  |
<!-- [[[end]]] -->

`missed` and `extra` count unmatched calls. For invalid output, each expected call goes in `format_error`. See the [matrix data](dashboard/public/data/confusion.json) and [case index](dashboard/public/data/cases/index.json) to trace errors to individual questions.

## Task and data

Each message maps to `{"tool_calls": [...]}` with one to eight distinct calls. One message can contain both a request the assistant can act on and a request that needs clarification.

| Action | When to use it | Arguments |
|---|---|---|
| `market_data` | Look up a company's price, volume or price change | `company`, `field` |
| `retrieve` | Find financial reports, news or research | `doc_type`, `company` (nullable for market or industry queries) |
| `clarify` | Ask for information needed to proceed | `missing` drawn from `company`, `time_range` and `metric` |
| `out_of_scope` | Decline unsupported requests, including predictions and investment advice | None |

[The Pydantic models](src/schemas.py) validate labels and predictions and generate the JSON schema used by Outlines. [Labeling rules](datasets/LABELING.md) describe how to handle ambiguous or compound requests. The [DeepEval integration](src/deepeval_metrics.py) runs the same deterministic scoring functions per case. For metrics with different denominators, use the pooled values in `metrics.json`.

| E1 split | Questions | Source | Purpose |
|---|---:|---|---|
| [Train](datasets/train.jsonl) | 500 | Claude Opus 5.5 | Learn the decision policy |
| [Validation](datasets/validation.jsonl) | 100 | Claude Opus 5.5 | Select a checkpoint |
| [Test](datasets/test.jsonl) | 300 | Claude Fable 5.2 | Measure performance on held-out questions |

Training and test data use separate templates and generation prompts. Groups stay within one split. The [freeze check](scripts/check_test_freeze.py) flags near duplicates using character 5-grams. The [split reader](src/split.py) verifies each frozen test file's SHA-256 before evaluation.

I [reviewed every single-turn test item](datasets/generation/test/REVIEW.md) after seeing the results and made no changes. I was the only reviewer. The training, validation, follow-up and demonstration examples received no human review. Performance on real requests remains an open question.

### Training and checkpoint selection

[The E1 configuration](configs/lora-0.5b.yaml) pins the base model revision. LoRA freezes the base weights and learns low-rank updates to the attention and feed-forward projections (rank 16, alpha 32, dropout 0.05). [Training](src/train.py) uses TRL and PEFT for three epochs, an effective batch size of eight and a learning rate of 0.0002. Only completion tokens contribute to the loss.

<!-- [[[cog
import cog
from src.report import readme_loss
cog.outl(readme_loss("en"))
]]] -->
```mermaid
xychart-beta
    title "Training loss, seed 17 (best validation loss 0.0077 at step 120)"
    x-axis "step" 5 --> 185
    y-axis "loss"
    line [0.2545, 0.1372, 0.0854, 0.0840, 0.1065, 0.0689, 0.0564, 0.0424, 0.0292, 0.0456, 0.0477, 0.0318, 0.0245, 0.0071, 0.0267, 0.0119, 0.0223, 0.0232, 0.0227, 0.0190, 0.0082, 0.0085, 0.0049, 0.0197, 0.0053, 0.0062, 0.0029, 0.0038, 0.0055, 0.0034, 0.0031, 0.0029, 0.0013, 0.0023, 0.0011, 0.0033, 0.0014]
```
<!-- [[[end]]] -->

The chart shows training loss. For each seed, I kept the checkpoint with the lowest validation loss and measured decision accuracy separately. [The seed 17 run](results/train-s17/env.json) records the GPU, token limit, number of truncated examples and selected checkpoint.

## What happens after a clarification?

When a user supplies a missing detail, the assistant has to decide whether it can act or should ask again.

<!-- [[[cog
import cog
from src.report import readme_followup
cog.outl(readme_followup("en"))
]]] -->
Across 76 follow-up questions, mean exact match rose from **16.67% to 83.33%** after retraining. The 9 cases that still needed clarification tell a different story. Across the three seeds, the models got **6** of those questions right before retraining and **4–5** afterward.
<!-- [[[end]]] -->

[Retraining](configs/lora-0.5b-followup.yaml) changed the training and validation sets and the batch configuration. The [follow-up comparison](results/followup/report.md) cannot isolate the effect of the added examples. The [single-turn regression check](results/followup-regression/report.md) uses the original test set.

[The LangGraph agent](src/agent/graph.py) runs independent calls in parallel, pauses for missing information and skips completed calls when it resumes. It allows two clarification rounds and up to three attempts for a transient tool failure. The [recordings](results/agent-traces/) use real model decisions and simulated tools, with scripted errors and delays. I selected the clips to demonstrate specific behaviors. They cannot estimate success rates.

## Running locally

### 1. Explore the published results without a GPU

The [E1 report](results/e1/report.md), [predictions](results/e1-b/predictions.jsonl) and [dashboard export](dashboard/public/data/manifest.json) are in Git. To explore them interactively, use Node.js 24.24.0 or a version supported by [the dashboard](dashboard/package.json). From the repository root, run these commands and open the address printed by Vite.

```sh
cd dashboard
npm ci
npm run dev
```

The public views work without model weights or a gateway. The live comparison requires an invitation and two running model servers.

For a guided walkthrough, run the [Slidev talk](slides/README.md) from a separate terminal at the repository root. Each light on slide 8 represents one test question. Switch training runs to see which decisions changed. On slide 11, watch the agent resume a request and skip a completed call, then choose the wrong tool for the remaining task. The [speaker notes](slides/speaker.md) include timings and evidence for each slide.

```sh
cd slides
npm ci
npm run build
npm run preview
```

### 2. Reproduce E1 on a CUDA GPU

Use Python 3.11–3.13 and [uv](https://docs.astral.sh/uv/). The recorded runs used an RTX 4070 Laptop GPU. The [training notebook](notebooks/train.ipynb) includes a smoke test and the complete E1 sequence for a Colab GPU.

[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/fortes1219/agent-decision-lab/blob/master/notebooks/train.ipynb)

**Choose a fresh output directory.** The repository includes completed run metadata but excludes adapter weights. Training and inference skip a run when its `env.json` records a completed stage. In Colab, set `BRANCH` to the revision's branch and `RESULTS` to a new directory outside the clone before running the notebook. Reuse that directory only to resume the same experiment.

The following Bash commands run all three training seeds and all eight inference runs from the repository root. They write to `outputs/e1-reproduction` and leave the published results intact.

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

Read `outputs/e1-reproduction/e1/report.md`. The experiment uses a single prompt. A few-shot baseline and a comparison with a larger model remain untested.

### 3. Run the live comparison on CPU

The live demo compares the base model with the **retrained seed 17 model**. Both use Q4_K_M with llama.cpp. The live view shows model decisions only. The E1 average belongs to the original three adapters.

<!-- [[[cog
import cog
from src.report import readme_quantization
cog.outl(readme_quantization("en"))
]]] -->
On llama.cpp, the retrained seed 17 model answered **236/300** single-turn questions correctly in F16 and **235/300** in Q4_K_M. Its GGUF file shrank from **948 to 379 MiB**.
<!-- [[[end]]] -->

[The quantization experiment](results/e6a/report.md) covers one adapter. It cannot establish equivalence. [CPU latency](results/q-speed/speed.md) was measured on a laptop, one request at a time, with prompt caching after the first request.

To build the models, use the training dependencies above and [llama.cpp b13368](https://github.com/ggml-org/llama.cpp/releases/tag/b13368). Put its source in `tools/llama.cpp-b13368/` and the binaries in `tools/bin/`. The [converter](scripts/to_gguf.py) expects `results/train-fu-s17/adapter`. In a fresh checkout, train the follow-up adapter on a GPU and copy it into place. If the correct weights are already there, run only the last command. Conversion runs on CPU, writes GGUF files under `models/` and updates `results/gguf/files.json`.

```sh
uv run --extra train python -m src.train --config configs/lora-0.5b-followup.yaml --seed 17 --run-id train-fu-s17 --results outputs
uv run --no-sync python -c "from shutil import copytree; copytree('outputs/train-fu-s17/adapter', 'results/train-fu-s17/adapter')"
uv run --extra train python -m scripts.to_gguf
```

Follow [the Docker Compose guide](deploy/DEPLOY.md) to configure invitations and start the [Rust gateway](gateway/src/routes.rs) and two isolated model servers. Only the gateway publishes a port. It tracks sessions and daily quotas in memory. Each model has its own queue and timeout.

## Verify the published results and README

From the root, run the checks below with uv. They use the committed `results/` and dashboard export, independently of your reproduction directory.

```sh
uv sync
uv run --no-sync python -m pytest tests/test_report.py -q
uv run --no-sync python -m src.dashboard.export --check
uv run --no-sync cog -I . --check README.md README_tzh.md
```

After an intentional update to the published results, regenerate the dashboard files first, then both READMEs. These commands overwrite the generated data and the marked text blocks.

```sh
uv run --no-sync python -m src.dashboard.export
uv run --no-sync cog -I . -r README.md README_tzh.md
uv run --no-sync cog -I . --check README.md README_tzh.md
```

## License

[MIT](LICENSE)

## CPU speed (50 validation prompts, 2 threads, 1 slot)

Measured on a laptop (12th Gen Intel(R) Core(TM) i7-12650H), not on the deployment machine. llama.cpp b13368.

| Model | File MiB | First request s | Median s | p95 s | Prompt tokens/s | Output tokens/s | Peak memory MiB |
|---|---|---|---|---|---|---|---|
| base-q4_k_m.gguf | 379 | 2.07 | 0.53 | 1.04 | 159 | 53.3 | 558 |
| ft-q4_k_m.gguf | 379 | 2.04 | 0.46 | 0.51 | 158 | 56.5 | 536 |

- Latency is the wall-clock time of one /v1/chat/completions request, sent one at a time.
- The first request runs on a freshly started server; later requests reuse the cached system prompt.
- Peak memory is the peak working set of the llama-server process.

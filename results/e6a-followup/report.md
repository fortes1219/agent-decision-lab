## e6a-followup on test_followup (n = 76)

| Metric | hf-ft: Fine-tuned s17, transformers | base-f16: Base, llama.cpp F16 | base-q4: Base, llama.cpp Q4_K_M | ft-f16: Fine-tuned s17, llama.cpp F16 | ft-q4: Fine-tuned s17, llama.cpp Q4_K_M |
|---|---|---|---|---|---|
| tool_call_set_exact_match | 0.789 | 0.224 | 0.184 | 0.789 | 0.829 |
| action_accuracy | 0.864 | 0.412 | 0.379 | 0.864 | 0.886 |
| argument_exact_match | 0.947 | 0.630 | 0.585 | 0.947 | 0.962 |
| macro_f1 | 0.860 | 0.357 | 0.266 | 0.860 | 0.882 |
| clarify_recall | 0.556 | 0.000 | 0.111 | 0.556 | 0.556 |
| json_validity | 1.000 | 0.855 | 0.895 | 1.000 | 1.000 |
| false_tool_call_rate | 0.444 | 0.889 | 0.889 | 0.444 | 0.444 |

- Cells with several runs show mean ± sample standard deviation over training seeds.
- Bootstrap CIs cover only the sampling of test items, not training seed variation; see ± for seeds.
- n/a: the metric has no denominator in at least one run.
- false_tool_call_rate: an invalid output counts as no tool call, so read it next to json_validity.

### Paired bootstrap (1000 resamples, seed 0)

Difference is candidate - baseline. A cell with several runs enters as the mean over its runs on each resample. Claim a difference only when the 95% CI excludes 0.

| Comparison | Metric | Difference | 95% CI | CI excludes 0 |
|---|---|---|---|---|
| base-q4 - base-f16 | tool_call_set_exact_match | -0.041 | [-0.118, +0.039] | no |
| base-q4 - base-f16 | action_accuracy | -0.036 | [-0.092, +0.019] | no |
| base-q4 - base-f16 | argument_exact_match | -0.046 | [-0.154, +0.057] | no |
| base-q4 - base-f16 | macro_f1 | -0.085 | [-0.220, +0.035] | no |
| base-q4 - base-f16 | clarify_recall | +0.113 | [+0.000, +0.364] | no |
| base-q4 - base-f16 | json_validity | +0.040 | [-0.039, +0.118] | no |
| base-q4 - base-f16 | false_tool_call_rate | +0.000 | [+0.000, +0.000] | no |
| ft-q4 - ft-f16 | tool_call_set_exact_match | +0.040 | [+0.000, +0.079] | no |
| ft-q4 - ft-f16 | action_accuracy | +0.023 | [+0.000, +0.057] | no |
| ft-q4 - ft-f16 | argument_exact_match | +0.014 | [+0.000, +0.042] | no |
| ft-q4 - ft-f16 | macro_f1 | +0.023 | [+0.000, +0.065] | no |
| ft-q4 - ft-f16 | clarify_recall | +0.000 | [+0.000, +0.000] | no |
| ft-q4 - ft-f16 | json_validity | +0.000 | [+0.000, +0.000] | no |
| ft-q4 - ft-f16 | false_tool_call_rate | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | tool_call_set_exact_match | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | action_accuracy | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | argument_exact_match | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | macro_f1 | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | clarify_recall | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | json_validity | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | false_tool_call_rate | +0.000 | [+0.000, +0.000] | no |
| ft-q4 - base-q4 | tool_call_set_exact_match | +0.647 | [+0.539, +0.750] | yes |
| ft-q4 - base-q4 | action_accuracy | +0.509 | [+0.413, +0.603] | yes |
| ft-q4 - base-q4 | argument_exact_match | +0.377 | [+0.252, +0.515] | yes |
| ft-q4 - base-q4 | macro_f1 | +0.530 | [+0.296, +0.695] | yes |
| ft-q4 - base-q4 | clarify_recall | +0.444 | [+0.100, +0.800] | yes |
| ft-q4 - base-q4 | json_validity | +0.107 | [+0.039, +0.184] | yes |
| ft-q4 - base-q4 | false_tool_call_rate | -0.445 | [-0.819, -0.125] | yes |

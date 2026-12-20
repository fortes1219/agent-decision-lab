## e6a on test (n = 300)

| Metric | hf-base: Base, transformers | base-f16: Base, llama.cpp F16 | base-q4: Base, llama.cpp Q4_K_M | hf-ft: Fine-tuned s17, transformers | ft-f16: Fine-tuned s17, llama.cpp F16 | ft-q4: Fine-tuned s17, llama.cpp Q4_K_M |
|---|---|---|---|---|---|---|
| tool_call_set_exact_match | 0.183 | 0.183 | 0.210 | 0.787 | 0.787 | 0.783 |
| action_accuracy | 0.426 | 0.404 | 0.394 | 0.886 | 0.886 | 0.875 |
| argument_exact_match | 0.636 | 0.648 | 0.628 | 0.927 | 0.927 | 0.932 |
| macro_f1 | 0.428 | 0.403 | 0.374 | 0.886 | 0.886 | 0.879 |
| clarify_recall | 0.450 | 0.300 | 0.200 | 0.750 | 0.750 | 0.725 |
| json_validity | 0.957 | 0.950 | 0.943 | 1.000 | 1.000 | 0.997 |
| false_tool_call_rate | 0.971 | 0.941 | 0.941 | 0.118 | 0.118 | 0.108 |

- Cells with several runs show mean ± sample standard deviation over training seeds.
- Bootstrap CIs cover only the sampling of test items, not training seed variation; see ± for seeds.
- n/a: the metric has no denominator in at least one run.
- false_tool_call_rate: an invalid output counts as no tool call, so read it next to json_validity.

### Paired bootstrap (1000 resamples, seed 0)

Difference is candidate - baseline. A cell with several runs enters as the mean over its runs on each resample. Claim a difference only when the 95% CI excludes 0.

| Comparison | Metric | Difference | 95% CI | CI excludes 0 |
|---|---|---|---|---|
| base-q4 - base-f16 | tool_call_set_exact_match | +0.027 | [-0.003, +0.057] | no |
| base-q4 - base-f16 | action_accuracy | -0.009 | [-0.041, +0.027] | no |
| base-q4 - base-f16 | argument_exact_match | -0.021 | [-0.073, +0.035] | no |
| base-q4 - base-f16 | macro_f1 | -0.028 | [-0.077, +0.022] | no |
| base-q4 - base-f16 | clarify_recall | -0.096 | [-0.210, +0.014] | no |
| base-q4 - base-f16 | json_validity | -0.008 | [-0.040, +0.023] | no |
| base-q4 - base-f16 | false_tool_call_rate | -0.002 | [-0.057, +0.052] | no |
| ft-q4 - ft-f16 | tool_call_set_exact_match | -0.003 | [-0.023, +0.017] | no |
| ft-q4 - ft-f16 | action_accuracy | -0.011 | [-0.026, +0.003] | no |
| ft-q4 - ft-f16 | argument_exact_match | +0.004 | [-0.012, +0.023] | no |
| ft-q4 - ft-f16 | macro_f1 | -0.006 | [-0.021, +0.007] | no |
| ft-q4 - ft-f16 | clarify_recall | -0.025 | [-0.063, +0.000] | no |
| ft-q4 - ft-f16 | json_validity | -0.003 | [-0.010, +0.000] | no |
| ft-q4 - ft-f16 | false_tool_call_rate | -0.010 | [-0.031, +0.000] | no |
| base-f16 - hf-base | tool_call_set_exact_match | +0.000 | [+0.000, +0.000] | no |
| base-f16 - hf-base | action_accuracy | -0.022 | [-0.045, -0.002] | yes |
| base-f16 - hf-base | argument_exact_match | +0.012 | [-0.019, +0.043] | no |
| base-f16 - hf-base | macro_f1 | -0.025 | [-0.056, +0.006] | no |
| base-f16 - hf-base | clarify_recall | -0.151 | [-0.231, -0.082] | yes |
| base-f16 - hf-base | json_validity | -0.006 | [-0.027, +0.017] | no |
| base-f16 - hf-base | false_tool_call_rate | -0.028 | [-0.062, +0.000] | no |
| ft-f16 - hf-ft | tool_call_set_exact_match | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | action_accuracy | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | argument_exact_match | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | macro_f1 | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | clarify_recall | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | json_validity | +0.000 | [+0.000, +0.000] | no |
| ft-f16 - hf-ft | false_tool_call_rate | +0.000 | [+0.000, +0.000] | no |
| ft-q4 - base-q4 | tool_call_set_exact_match | +0.575 | [+0.517, +0.633] | yes |
| ft-q4 - base-q4 | action_accuracy | +0.482 | [+0.430, +0.538] | yes |
| ft-q4 - base-q4 | argument_exact_match | +0.304 | [+0.235, +0.373] | yes |
| ft-q4 - base-q4 | macro_f1 | +0.506 | [+0.452, +0.559] | yes |
| ft-q4 - base-q4 | clarify_recall | +0.526 | [+0.387, +0.661] | yes |
| ft-q4 - base-q4 | json_validity | +0.053 | [+0.030, +0.080] | yes |
| ft-q4 - base-q4 | false_tool_call_rate | -0.835 | [-0.907, -0.759] | yes |

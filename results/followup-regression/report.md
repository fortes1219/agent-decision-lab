## followup-regression on test (n = 300)

| Metric | old: E1 LoRA, CD on | new: Follow-up LoRA, CD on |
|---|---|---|
| tool_call_set_exact_match | 0.819 ± 0.021 | 0.816 ± 0.028 |
| action_accuracy | 0.908 ± 0.012 | 0.906 ± 0.021 |
| argument_exact_match | 0.933 ± 0.013 | 0.939 ± 0.011 |
| macro_f1 | 0.909 ± 0.012 | 0.902 ± 0.024 |
| clarify_recall | 0.838 ± 0.022 | 0.783 ± 0.047 |
| json_validity | 0.999 ± 0.002 | 1.000 ± 0.000 |
| false_tool_call_rate | 0.085 ± 0.028 | 0.101 ± 0.020 |

- Cells with several runs show mean ± sample standard deviation over training seeds.
- Bootstrap CIs cover only the sampling of test items, not training seed variation; see ± for seeds.
- n/a: the metric has no denominator in at least one run.
- false_tool_call_rate: an invalid output counts as no tool call, so read it next to json_validity.

### Paired bootstrap (1000 resamples, seed 0)

Difference is candidate - baseline. A cell with several runs enters as the mean over its runs on each resample. Claim a difference only when the 95% CI excludes 0.

| Comparison | Metric | Difference | 95% CI | CI excludes 0 |
|---|---|---|---|---|
| new - old | tool_call_set_exact_match | -0.004 | [-0.033, +0.024] | no |
| new - old | action_accuracy | -0.002 | [-0.021, +0.015] | no |
| new - old | argument_exact_match | +0.005 | [-0.014, +0.026] | no |
| new - old | macro_f1 | -0.007 | [-0.029, +0.014] | no |
| new - old | clarify_recall | -0.053 | [-0.124, +0.016] | no |
| new - old | json_validity | +0.001 | [+0.000, +0.003] | no |
| new - old | false_tool_call_rate | +0.017 | [-0.018, +0.059] | no |

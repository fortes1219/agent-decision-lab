## followup on test_followup (n = 76)

| Metric | old: E1 LoRA, CD on | new: Follow-up LoRA, CD on |
|---|---|---|
| tool_call_set_exact_match | 0.167 ± 0.033 | 0.833 ± 0.040 |
| action_accuracy | 0.289 ± 0.025 | 0.883 ± 0.024 |
| argument_exact_match | 0.844 ± 0.035 | 0.957 ± 0.008 |
| macro_f1 | 0.297 ± 0.043 | 0.878 ± 0.027 |
| clarify_recall | 1.000 ± 0.000 | 0.593 ± 0.064 |
| json_validity | 0.991 ± 0.008 | 1.000 ± 0.000 |
| false_tool_call_rate | 0.000 ± 0.000 | 0.407 ± 0.064 |

- Cells with several runs show mean ± sample standard deviation over training seeds.
- Bootstrap CIs cover only the sampling of test items, not training seed variation; see ± for seeds.
- n/a: the metric has no denominator in at least one run.
- false_tool_call_rate: an invalid output counts as no tool call, so read it next to json_validity.

### Paired bootstrap (1000 resamples, seed 0)

Difference is candidate - baseline. A cell with several runs enters as the mean over its runs on each resample. Claim a difference only when the 95% CI excludes 0.

| Comparison | Metric | Difference | 95% CI | CI excludes 0 |
|---|---|---|---|---|
| new - old | tool_call_set_exact_match | +0.669 | [+0.548, +0.781] | yes |
| new - old | action_accuracy | +0.597 | [+0.468, +0.727] | yes |
| new - old | argument_exact_match | +0.113 | [-0.004, +0.265] | no |
| new - old | macro_f1 | +0.500 | [+0.314, +0.661] | yes |
| new - old | clarify_recall | -0.413 | [-0.700, -0.133] | yes |
| new - old | json_validity | +0.009 | [+0.000, +0.022] | no |
| new - old | false_tool_call_rate | +0.413 | [+0.133, +0.700] | yes |

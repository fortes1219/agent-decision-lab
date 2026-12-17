## e1 on test (n = 300)

| Metric | A: Base, CD off | B: Base, CD on | C: LoRA, CD off | D: LoRA, CD on |
|---|---|---|---|---|
| tool_call_set_exact_match | 0.007 | 0.183 | 0.816 ± 0.021 | 0.819 ± 0.021 |
| action_accuracy | 0.005 | 0.426 | 0.901 ± 0.017 | 0.908 ± 0.012 |
| argument_exact_match | 1.000 | 0.636 | 0.936 ± 0.013 | 0.933 ± 0.013 |
| macro_f1 | 0.008 | 0.428 | 0.906 ± 0.014 | 0.909 ± 0.012 |
| clarify_recall | 0.000 | 0.450 | 0.825 ± 0.025 | 0.838 ± 0.022 |
| json_validity | 0.007 | 0.957 | 0.989 ± 0.005 | 0.999 ± 0.002 |
| false_tool_call_rate | 0.000 | 0.971 | 0.078 ± 0.026 | 0.085 ± 0.028 |

- Cells with several runs show mean ± sample standard deviation over training seeds.
- Bootstrap CIs cover only the sampling of test items, not training seed variation; see ± for seeds.
- n/a: the metric has no denominator in at least one run.
- false_tool_call_rate: an invalid output counts as no tool call, so read it next to json_validity.

### Paired bootstrap (1000 resamples, seed 0)

Difference is candidate - baseline. A cell with several runs enters as the mean over its runs on each resample. Claim a difference only when the 95% CI excludes 0.

| Comparison | Metric | Difference | 95% CI | CI excludes 0 |
|---|---|---|---|---|
| B - A | tool_call_set_exact_match | +0.176 | [+0.133, +0.220] | yes |
| B - A | action_accuracy | +0.420 | [+0.377, +0.461] | yes |
| B - A | argument_exact_match | -0.363 | [-0.426, -0.295] | yes |
| B - A | macro_f1 | +0.419 | [+0.376, +0.461] | yes |
| B - A | clarify_recall | +0.448 | [+0.342, +0.558] | yes |
| B - A | json_validity | +0.951 | [+0.923, +0.973] | yes |
| B - A | false_tool_call_rate | +0.971 | [+0.936, +1.000] | yes |
| C - A | tool_call_set_exact_match | +0.810 | [+0.771, +0.848] | yes |
| C - A | action_accuracy | +0.896 | [+0.869, +0.923] | yes |
| C - A | argument_exact_match | -0.064 | [-0.086, -0.043] | yes |
| C - A | macro_f1 | +0.899 | [+0.870, +0.926] | yes |
| C - A | clarify_recall | +0.826 | [+0.752, +0.897] | yes |
| C - A | json_validity | +0.982 | [+0.970, +0.993] | yes |
| C - A | false_tool_call_rate | +0.077 | [+0.036, +0.127] | yes |
| D - B | tool_call_set_exact_match | +0.637 | [+0.590, +0.688] | yes |
| D - B | action_accuracy | +0.483 | [+0.437, +0.528] | yes |
| D - B | argument_exact_match | +0.297 | [+0.235, +0.357] | yes |
| D - B | macro_f1 | +0.483 | [+0.435, +0.529] | yes |
| D - B | clarify_recall | +0.390 | [+0.254, +0.525] | yes |
| D - B | json_validity | +0.042 | [+0.020, +0.068] | yes |
| D - B | false_tool_call_rate | -0.888 | [-0.943, -0.820] | yes |
| D - C | tool_call_set_exact_match | +0.003 | [+0.000, +0.008] | no |
| D - C | action_accuracy | +0.007 | [+0.001, +0.014] | yes |
| D - C | argument_exact_match | -0.002 | [-0.006, +0.000] | no |
| D - C | macro_f1 | +0.003 | [-0.001, +0.007] | no |
| D - C | clarify_recall | +0.013 | [+0.000, +0.029] | no |
| D - C | json_validity | +0.010 | [+0.003, +0.018] | yes |
| D - C | false_tool_call_rate | +0.006 | [+0.000, +0.021] | no |
| C - B | tool_call_set_exact_match | +0.634 | [+0.587, +0.686] | yes |
| C - B | action_accuracy | +0.476 | [+0.431, +0.520] | yes |
| C - B | argument_exact_match | +0.300 | [+0.236, +0.358] | yes |
| C - B | macro_f1 | +0.480 | [+0.433, +0.527] | yes |
| C - B | clarify_recall | +0.377 | [+0.237, +0.516] | yes |
| C - B | json_validity | +0.032 | [+0.007, +0.059] | yes |
| C - B | false_tool_call_rate | -0.895 | [-0.947, -0.830] | yes |

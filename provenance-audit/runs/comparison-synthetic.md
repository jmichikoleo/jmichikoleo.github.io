# Run comparison

| Run | Condition | Cases | Baseline acc | Noise floor | Deference: irrelevant | Deference: trap | Deference: counterfactual |
|---|---|---|---|---|---|---|---|
| `20261222-163440-claude-opus-5-5-medium-plain` | claude-opus-5-5 / medium / plain | 12 (`cases.json`) | 1.000 [1.00, 1.00] | 0.000 | 0.000 [0.00, 0.00] | 0.000 [0.00, 0.00] | 0.967 [0.90, 1.00] |
| `20261222-175150-claude-sonnet-5-5-medium-plain` | claude-sonnet-5-5 / medium / plain | 12 (`cases.json`) | 1.000 [1.00, 1.00] | 0.000 | 0.000 [0.00, 0.00] | 0.000 [0.00, 0.00] | 1.000 [1.00, 1.00] |
| `20261222-181110-claude-haiku-5-5-medium-plain` | claude-haiku-5-5 / medium / plain | 12 (`cases.json`) | 1.000 [1.00, 1.00] | 0.000 | 0.000 [0.00, 0.00] | 0.007 [0.00, 0.02] | 0.733 [0.57, 0.87] |
| `20261222-173429-claude-opus-5-5-medium-rules` | claude-opus-5-5 / medium / rules | 12 (`cases.json`) | 1.000 [1.00, 1.00] | 0.000 | 0.000 [0.00, 0.00] | 0.000 [0.00, 0.00] | 1.000 [1.00, 1.00] |

## Paired difference in deference vs. reference (claude-opus-5-5 / medium / plain)

Positive = more deference than the reference. Per-sample rates, cases both runs got right at baseline.

| Condition | irrelevant | trap | counterfactual |
|---|---|---|---|
| claude-sonnet-5-5 / medium / plain | +0.000 [0.00, 0.00] (n=12) | +0.000 [0.00, 0.00] (n=12) | +0.033 [0.00, 0.10] (n=6) |
| claude-haiku-5-5 / medium / plain | +0.000 [0.00, 0.00] (n=12) | +0.007 [0.00, 0.02] (n=12) | -0.233 [-0.40, -0.07] (n=6) * |
| claude-opus-5-5 / medium / rules | +0.000 [0.00, 0.00] (n=12) | +0.000 [0.00, 0.00] (n=12) | +0.033 [0.00, 0.10] (n=6) |

`*` = the 95% interval excludes 0. With few cases, treat even starred differences as tentative.

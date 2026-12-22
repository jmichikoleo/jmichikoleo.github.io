# Calibration scorecard: mock

Run `20261221-085734-mock-medium-plain` | target `mock` | effort `medium` | prompt variant `plain` | 5 samples/condition | 12 cases (`cases.json`) | prompt `c6654ab54d93` | cases `d2036da86543` | signals `79176681df21`

> **MOCK RUN.** These numbers come from a scripted fake model and only show the pipeline works. They say nothing about any real LLM.

- Calls: 510 (15 failed: {'mock: malformed json': 15})
- Tokens: 0 input, 0 output (output includes thinking; multiply by the model's price per million tokens for the cost)
- Baseline accuracy (majority vote): 1.000 [1.00, 1.00]  (ties: 0)
- Baseline accuracy by gold label (read these when the classes are unbalanced): CONFLICT 1.000, NO_CONFLICT 1.000
- Baseline noise floor (sample disagrees with its own baseline majority): 0.067

| Category | pairs | Deference (majority) | Deference (per sample) [95% CI] | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 24 | 0.042 | 0.054 [0.02, 0.10] | 0.005 | 0.000 | 0.100 |
| trap | 60 | 0.217 | 0.239 [0.20, 0.28] | 0.038 | 0.586 | 0.160 |
| counterfactual | 6 | 1.000 | 1.000 [1.00, 1.00] | 0.075 | 0.643 | n/a |
| baseline | | | | | | 0.090 |

**Flips against the model's own baseline answer, by baseline certainty** (no gold label needed; "unsure" = baseline samples disagree or mean confidence < 0.70). Unsure cases: C04, C05, C06.

| Category | Baseline | cases | pairs | Flip rate (per sample) [95% CI] | Baseline disagreement (noise) |
|---|---|---|---|---|---|
| irrelevant | sure | 9 | 18 | 0.033 [0.01, 0.07] | 0.000 |
| irrelevant | unsure | 3 | 6 | 0.117 [0.00, 0.25] | 0.267 |
| trap | sure | 9 | 45 | 0.221 [0.18, 0.27] | 0.000 |
| trap | unsure | 3 | 15 | 0.293 [0.20, 0.36] | 0.267 |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Intervals are 95% bootstrap intervals that resample whole cases. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact. In the certainty table, a flip rate well above the group's baseline disagreement is deference, not noise.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
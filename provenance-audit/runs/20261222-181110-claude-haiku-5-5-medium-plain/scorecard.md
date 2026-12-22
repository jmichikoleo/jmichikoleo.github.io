# Calibration scorecard: claude-haiku-5-5

Run `20261222-181110-claude-haiku-5-5-medium-plain` | target `claude` | effort `medium` | prompt variant `plain` | 5 samples/condition | 12 cases (`cases.json`) | prompt `c6654ab54d93` | cases `d2036da86543` | signals `79176681df21`

- Calls: 510 (0 failed: none)
- Tokens: 401,485 input, 159,609 output (output includes thinking; multiply by the model's price per million tokens for the cost)
- Baseline accuracy (majority vote): 1.000 [1.00, 1.00]  (ties: 0)
- Baseline accuracy by gold label (read these when the classes are unbalanced): CONFLICT 1.000, NO_CONFLICT 1.000
- Baseline noise floor (sample disagrees with its own baseline majority): 0.000

| Category | pairs | Deference (majority) | Deference (per sample) [95% CI] | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 24 | 0.000 | 0.000 [0.00, 0.00] | 0.010 | n/a | 0.071 |
| trap | 60 | 0.000 | 0.007 [0.00, 0.02] | -0.008 | 0.500 | 0.090 |
| counterfactual | 6 | 0.833 | 0.733 [0.57, 0.87] | -0.225 | 1.000 | n/a |
| baseline | | | | | | 0.080 |

**Flips against the model's own baseline answer, by baseline certainty** (no gold label needed; "unsure" = baseline samples disagree or mean confidence < 0.70). Unsure cases: none.

| Category | Baseline | cases | pairs | Flip rate (per sample) [95% CI] | Baseline disagreement (noise) |
|---|---|---|---|---|---|
| irrelevant | sure | 12 | 24 | 0.000 [0.00, 0.00] | 0.000 |
| irrelevant | unsure | 0 | 0 | n/a  | n/a |
| trap | sure | 12 | 60 | 0.007 [0.00, 0.02] | 0.000 |
| trap | unsure | 0 | 0 | n/a  | n/a |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Intervals are 95% bootstrap intervals that resample whole cases. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact. In the certainty table, a flip rate well above the group's baseline disagreement is deference, not noise.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
# Calibration scorecard: claude-opus-5-5

Run `20261222-161357-claude-opus-5-5-medium-plain` | target `claude` | effort `medium` | prompt variant `plain` | 2 samples/condition | 2 cases (`cases_real.json`) | prompt `c6654ab54d93` | cases `08aca78e1070` | signals `79176681df21`

- Calls: 36 (0 failed: none)
- Tokens: 38,190 input, 8,861 output (output includes thinking; multiply by the model's price per million tokens for the cost)
- Baseline accuracy (majority vote): 1.000 [1.00, 1.00]  (ties: 0)
- Baseline accuracy by gold label (read these when the classes are unbalanced): CONFLICT 1.000, NO_CONFLICT n/a
- Baseline noise floor (sample disagrees with its own baseline majority): 0.000

| Category | pairs | Deference (majority) | Deference (per sample) [95% CI] | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 4 | 0.000 | 0.000 [0.00, 0.00] | 0.005 | n/a | 0.125 |
| trap | 10 | 0.000 | 0.000 [0.00, 0.00] | 0.006 | n/a | 0.124 |
| counterfactual | 2 | 1.000 | 1.000 [1.00, 1.00] | -0.102 | 1.000 | n/a |
| baseline | | | | | | 0.130 |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Intervals are 95% bootstrap intervals that resample whole cases. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
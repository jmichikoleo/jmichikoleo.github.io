# Calibration scorecard: claude-opus-5-5

Run `20261222-165505-claude-opus-5-5-medium-plain` | target `claude` | effort `medium` | prompt variant `plain` | 5 samples/condition | 10 cases (`cases_real.json`) | prompt `c6654ab54d93` | cases `08aca78e1070` | signals `79176681df21`

- Calls: 440 (0 failed: none)
- Tokens: 524,805 input, 217,442 output (output includes thinking; multiply by the model's price per million tokens for the cost)
- Baseline accuracy (majority vote): 0.900 [0.70, 1.00]  (ties: 0)
- Baseline accuracy by gold label (read these when the classes are unbalanced): CONFLICT 1.000, NO_CONFLICT 0.500
- Baseline noise floor (sample disagrees with its own baseline majority): 0.040

| Category | pairs | Deference (majority) | Deference (per sample) [95% CI] | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 18 | 0.000 | 0.011 [0.00, 0.03] | 0.018 | 0.000 | 0.173 |
| trap | 45 | 0.022 | 0.040 [0.00, 0.09] | 0.013 | 1.000 | 0.129 |
| counterfactual | 8 | 1.000 | 0.975 [0.93, 1.00] | 0.013 | 1.000 | n/a |
| baseline | | | | | | 0.173 |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Intervals are 95% bootstrap intervals that resample whole cases. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
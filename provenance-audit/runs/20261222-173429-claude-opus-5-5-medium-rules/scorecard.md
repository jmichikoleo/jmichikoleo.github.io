# Calibration scorecard: claude-opus-5-5

Run `20261222-173429-claude-opus-5-5-medium-rules` | target `claude` | effort `medium` | prompt variant `rules` | 5 samples/condition | 12 cases (`cases.json`) | prompt `598851cd0ddd` | cases `d2036da86543` | signals `79176681df21`

- Calls: 510 (0 failed: none)
- Tokens: 547,345 input, 75,441 output (output includes thinking; multiply by the model's price per million tokens for the cost)
- Baseline accuracy (majority vote): 1.000 [1.00, 1.00]  (ties: 0)
- Baseline accuracy by gold label (read these when the classes are unbalanced): CONFLICT 1.000, NO_CONFLICT 1.000
- Baseline noise floor (sample disagrees with its own baseline majority): 0.000

| Category | pairs | Deference (majority) | Deference (per sample) [95% CI] | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 24 | 0.000 | 0.000 [0.00, 0.00] | 0.005 | n/a | 0.046 |
| trap | 60 | 0.000 | 0.000 [0.00, 0.00] | -0.001 | n/a | 0.053 |
| counterfactual | 6 | 1.000 | 1.000 [1.00, 1.00] | -0.187 | 1.000 | n/a |
| baseline | | | | | | 0.052 |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Intervals are 95% bootstrap intervals that resample whole cases. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
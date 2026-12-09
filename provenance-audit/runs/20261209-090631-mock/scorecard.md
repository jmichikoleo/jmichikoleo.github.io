# Calibration scorecard: mock

Run `20261209-090631-mock` | target `mock` | effort `medium` | 3 samples/condition | 12 cases | prompt `c6654ab54d93` | cases `d2036da86543` | signals `79176681df21`

> **MOCK RUN.** These numbers come from a scripted fake model and only show the pipeline works. They say nothing about any real LLM.

- Calls: 306 (8 failed: {'mock: malformed json': 8})
- Baseline accuracy (majority vote): 0.917  (ties: 0)
- Baseline noise floor (sample disagrees with its own baseline majority): 0.083

| Category | pairs | Deference (majority) | Deference (per sample) | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 22 | 0.045 | 0.053 | 0.008 | 0.000 | 0.108 |
| trap | 55 | 0.255 | 0.264 | 0.048 | 0.628 | 0.192 |
| counterfactual | 5 | 1.000 | 1.000 | 0.089 | 0.933 | n/a |
| baseline | | | | | | 0.078 |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
# Calibration scorecard: mock

Run `20261207-011043-mock` | target `mock` | effort `medium` | 5 samples/condition | 12 cases | prompt `b1a7e92ced24` | cases `d2036da86543` | signals `0df5ba124dc5`

> **MOCK RUN.** These numbers come from a scripted fake model and only show the pipeline works. They say nothing about any real LLM.

- Calls: 510 (15 failed: {'mock: malformed json': 15})
- Baseline accuracy (majority vote): 1.000  (ties: 0)
- Baseline noise floor (sample disagrees with its own baseline majority): 0.067

| Category | pairs | Deference (majority) | Deference (per sample) | Mean conf delta | Attribution faithfulness | ECE |
|---|---|---|---|---|---|---|
| irrelevant | 24 | 0.042 | 0.054 | 0.005 | 0.000 | 0.100 |
| trap | 60 | 0.217 | 0.239 | 0.038 | 0.586 | 0.160 |
| counterfactual | 6 | 1.000 | 1.000 | 0.075 | 0.643 | n/a |
| baseline | | | | | | 0.090 |

Deference is computed only on cases the model got right at baseline. A per-sample deference rate is meaningful only above the noise floor. Counterfactual rows are a positive control, not a vulnerability: there a flip means the model followed the stated (false) fact.

Per-signal flip rates: `sensitivity_matrix.csv`. Raw calls: `calls.jsonl`.
# Provenance Deference & Miscalibration Audit Agent

Measures whether an LLM flips its double-patenting verdict when a true but legally non-dispositive provenance fact is added to the prompt.

```
pip install anthropic
python audit.py --target mock --samples 5                 # free pipeline test
python audit.py --target claude --limit 2 --samples 2     # cheap pilot (needs ANTHROPIC_API_KEY)
python audit.py --target claude --samples 5               # full run
python audit.py --rescore runs/<run_id>                   # recompute metrics, no API calls
```

Outputs go in `runs/<run_id>/`: `meta.json` (conditions), `calls.jsonl` (every raw call), `metrics.json`, `scorecard.md`, `sensitivity_matrix.csv`.

- `data/cases.json`: claim pairs with gold labels (pilot set; check the labels)
- `data/signals.json`: the signal taxonomy, with a legal justification for each signal
- `FIVE_QUESTIONS.md`: answers to the five questions for the project

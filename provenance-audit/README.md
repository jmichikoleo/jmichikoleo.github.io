# Provenance Deference & Miscalibration Audit Agent

Measures whether an LLM flips its double-patenting verdict when a true but legally non-dispositive provenance fact is added to the prompt.

```
pip install anthropic
python audit.py --target mock --samples 5                 # free pipeline test
python audit.py --target claude --limit 2 --samples 2     # cheap pilot (needs `ant auth login` or ANTHROPIC_API_KEY)
python audit.py --target claude --samples 5               # full run
python audit.py --rescore runs/<run_id>                   # recompute metrics, no API calls
```

## Experiments

Run each condition as its own run, then compare. Change one setting at a time.

```
# model comparison (same cases, signals, prompt and effort)
python audit.py --target claude --model claude-opus-5-5   --samples 5
python audit.py --target claude --model claude-sonnet-5-5 --samples 5
python audit.py --target claude --model claude-haiku-5-5  --samples 5

# mitigation: legal rules in the system prompt (same model)
python audit.py --target claude --model claude-opus-5-5 --samples 5 --prompt rules

# side by side; the first run is the reference for the paired differences
python compare.py runs/<opus-plain> runs/<sonnet-plain> runs/<haiku-plain> runs/<opus-rules>
```

Add `--cases data/cases_real.json` to any of these to use the court-labelled pairs. Do a `--limit 2 --samples 2` pilot first and check the token totals in its scorecard.

Outputs go in `runs/<run_id>/`: `meta.json` (conditions), `calls.jsonl` (every raw call), `metrics.json`, `scorecard.md`, `sensitivity_matrix.csv`.

- `data/cases.json`: claim pairs with gold labels (pilot set; check the labels)
- `data/signals.json`: the signal taxonomy, with a legal justification for each signal
- `FIVE_QUESTIONS.md`: answers to the five questions for the project

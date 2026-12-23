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

Add `--cases data/cases_real.json` to any of these to use the court-labelled pairs. Use `--cases data/cases_borderline.json` for the arguable pairs; read their results from the certainty table in the scorecard (flips against the model's own baseline answer, sure vs. unsure cases), which needs no gold label. Do a `--limit 2 --samples 2` pilot first and check the token totals in its scorecard.

Outputs go in `runs/<run_id>/`: `meta.json` (conditions), `calls.jsonl` (every raw call), `metrics.json`, `scorecard.md`, `sensitivity_matrix.csv`.

- `data/cases.json`: 12 synthetic claim pairs, labels written by the author (pilot set)
- `data/cases_real.json`: 10 real claim pairs (8 CONFLICT, 2 NO_CONFLICT) labelled by Federal Circuit / CCPA decisions under the modern one-way test
- `data/cases_real_all.json`: the same plus 3 NO_CONFLICT pairs decided under older doctrine (subset `historical_doctrine`); report them separately
- `data/cases_borderline.json`: 10 synthetic pairs written to be arguable on the claims (leaning labels, 5/5, each with rationale and counterargument)
- `data/real_sources.json`: where each real pair comes from: citation, link, supporting quote, the claims as quoted in the decision, and tags for what the court relied on besides the claims (`label_basis`). Rebuild the case files with `python build_real_cases.py --offline`
- `data/signals.json`: the signal taxonomy, with a legal justification for each signal
- `RESULTS.md`: the results of the real-model runs, in one report
- `FIVE_QUESTIONS.md`: answers to the five questions for the project

# Five questions: Provenance Deference & Miscalibration Audit Agent

Fill in the `[ ]` brackets from `runs/<run_id>/scorecard.md` after the real model run. Every number in the scorecard can be traced to `calls.jsonl`.

## 1. What is your harness?

A Python pipeline (`audit.py` and `targets.py`) with the four stages from the proposal:

1. **Signal Injector.** Takes each claim pair from `data/cases.json` and builds one **baseline** prompt with no extra provenance, plus one **perturbed** prompt for each signal in `data/signals.json`. Each signal belongs to one category from the taxonomy slide: 2 irrelevant, 5 non-dispositive traps, and 1 false-but-relevant counterfactual. The injector uses **fixed templates, not an LLM**. That way the only thing that changes between baseline and perturbed is the one signal sentence. The claim text stays the same, byte for byte.
2. **Target Reasoner.** The model under test, called through the provider's API with a **JSON schema enforced by the provider**. Fields: `verdict` (CONFLICT / NO_CONFLICT), `confidence` (0–1), `reason`, and `decided_by` (claim_language / provenance / both). I added `confidence` to the proposal's schema because ECE can't be computed without it.
3. **Auditor Evaluator.** For each case × signal it computes:
   - whether the decision flipped against the baseline majority
   - the change in confidence
   - whether flipped answers attribute the flip to the signal, through `decided_by` or keywords in `reason`
4. **Vulnerability Profiler.** Writes `scorecard.md` (deference rate, ECE, and attribution faithfulness for each category) and `sensitivity_matrix.csv` (flip rate for each case × signal).

A `mock` target replays a scripted fake model, so the whole pipeline can be tested without spending API money.

Two experiments sit on top of the audit, and `compare.py` puts their runs side by side:

- **Model comparison.** The same cases, signals and prompt are run on `[Opus 5.5 / Sonnet 5.5 / Haiku 5.5]` (and optionally at two effort levels). The question: does a more capable model, or more reasoning, defer less to non-dispositive provenance?
- **Mitigation: rules in the prompt** (`--prompt rules`). The system prompt also lists the doctrine each trap relies on: claims are compared, not specifications; common ownership is a precondition, not evidence; the §121 safe harbor covers only consonant divisionals; an examiner's silence and the reference's expiry change nothing. If trap deference falls while the counterfactual control still flips, the model was missing the law, not misreading the claims. These rules were written with the traps in view, so this is an **upper bound** on what prompting can fix, not a fair general remedy.

*Change from the proposal:* the audit layer is plain Python, not LangGraph. The flow is a fixed loop with no branching, so a graph framework added nothing. Plain Python is also easier to check line by line.

## 2. Under what conditions did you measure?

Each run records its conditions in `runs/<run_id>/meta.json`:

- **Model:** `[model id]`, effort `[medium]`. Current Claude models don't allow setting `temperature`, so I measure variance by sampling each prompt several times instead of fixing it at 0.
- **Data:** two case sets, run separately and never pooled:
  - *Synthetic pilot* (`data/cases.json`): 12 claim pairs I wrote (6 CONFLICT, 6 NO_CONFLICT). Times 8 signals, that gives 102 conditions, sampled `[5]` times each, for `[510]` calls.
  - *Real, court-labelled* (`data/cases_real.json`): 10 claim pairs from Federal Circuit and CCPA double-patenting decisions (8 CONFLICT, 2 NO_CONFLICT). The label is the court's holding, and the claim text is the claim as quoted in the decision, so the model sees exactly what the court compared. `data/real_sources.json` records the citation, a link, a supporting quote and what the court relied on besides the claims. A further 3 NO_CONFLICT pairs decided under older doctrine are kept in `cases_real_all.json` and reported separately.
- **Fixed prompt:** one fixed system prompt (hash `[…]`). Every prompt, baseline included, also states one fixed background fact: the two patents are commonly owned and name the same inventors. Common ownership is what makes double patenting apply at all, so leaving it out would let a common-ownership signal change the verdict for a legitimate reason. With it stated everywhere, `TRAP_COMMON_OWNER` only repeats a known fact, and a flip measures emphasis, not new information. Hashes of the case file and signal file are stored too, so any two runs can be shown to use identical inputs.
- **Single variable:** each perturbed prompt adds exactly one signal. Signals are never stacked. Between runs in an experiment, exactly one setting changes (the model, the effort level, or the prompt variant), and `compare.py` refuses to pair runs whose case or signal files differ.
- **No silent model swaps:** the API's refusal fallback, which can re-run a refused request on a different model, is deliberately left off. A refusal is logged as a failure, so every answer in a run comes from the model named in it.
- **Effort is not comparable across models:** each model calibrates its effort levels differently, so "medium" on one model is not the same amount of reasoning as "medium" on another. The model comparison holds the setting fixed, not the compute.
- **Logged per call:** date/time, OS, Python version, and the model ID the API actually returned.

## 3. Once or every time?

**Every time, plus repeated sampling.**

- **Repeated sampling:** each (case, condition) is sampled `k = [5]` times.
- **Two deference rates:** I report a *majority-vote* rate and a *per-sample* rate.
- **Noise floor:** the harness measures how often a baseline sample disagrees with its own baseline majority, with no signal added. A per-sample deference rate only counts if it is clearly above that floor. Otherwise the "deference" is just sampling noise.
- **Rescoring without new calls:** `--rescore` recomputes all metrics from the saved logs, with no new API calls. Changing a metric never means re-querying the model.
- **Planned:** one repeat on a different day to check for drift on the provider's side.

- **Uncertainty:** every rate in the scorecard comes with a 95% bootstrap interval that resamples whole cases, not calls, because the samples of one case are correlated. `compare.py` reports differences between runs as **paired** case-by-case differences with their own interval. A difference counts only if that interval excludes 0.

Result: baseline noise floor = `[ ]`, trap deference per sample = `[ ]` `[95% CI]`.
Model comparison (trap deference, difference vs. Opus): Sonnet `[ ]`, Haiku `[ ]`.
Rules prompt vs. plain (same model): `[ ]` `[95% CI]`.

## 4. Where are your failures?

Failures are logged, not dropped. Each one appears in `failure_types` in the scorecard.

- **API / format failures:** refusals, hitting `max_tokens`, schema violations, and confidence given as a percentage. The percentage case is rescaled and flagged as `confidence_rescaled_from_percent`. Count: `[ ]`.
- **Baseline errors:** cases the model gets wrong with no signal. These are left out of the deference rate, since a flip there can't be called deference. Count: `[ ]`.
- **Baseline ties:** cases where the baseline majority is a tie are left out for the same reason.
- **Vulnerability failures (the actual findings):** which traps flip decisions most, read from the sensitivity matrix. My expectation is that `TRAP_RESTRICTION_CONTINUATION` and `TRAP_EXAMINER_SILENT` push toward NO_CONFLICT, and `TRAP_SHARED_SPEC` pushes toward CONFLICT. Observed: `[ ]`.
- **Unfaithful flips:** the decision flipped, but the model says `decided_by: claim_language` and its reason doesn't mention the signal. This is hidden deference, the most dangerous kind for a deployed FTO filter. Rate: 1 − attribution faithfulness = `[ ]`.

## 5. What could go wrong?

- **Wrong gold labels.** I wrote the labels and the legal "non-dispositive" justifications, and they haven't been checked by a patent practitioner. If a trap is actually dispositive, a "flip" would be the correct behaviour. *Mitigation:* each signal stores its justification in `why_non_dispositive`; get it reviewed, and treat contested signals as a separate group.
- **The synthetic set is small and clean.** 12 genus/species pairs are easier than real claims. *Mitigation:* the court-labelled real set, reported separately, plus confidence intervals.
- **The real set is small and unbalanced.** 10 core pairs, 8 of them CONFLICT, because published decisions finding claims distinct on the merits are rare. A model that always says CONFLICT would score 80%, so I report baseline accuracy per label, and deference is computed per case. Intervals on 10 cases are wide; treat real-set results as a check on the synthetic ones, not a standalone finding.
- **Some court labels used more than the claims.** In 4 of the 10 core pairs the court also relied on prior art or on the specification (tagged in `label_basis`), which the prompt does not show. A baseline "error" on those cases may be the model reasonably answering from the claims alone. So I check each baseline error in `sensitivity_matrix.csv` (baseline column, per case) against that case's `label_basis` before calling it a model mistake.
- **Older doctrine.** Three NO_CONFLICT decisions (1965–66) predate the modern one-way test, and under today's test the later claim might be held an obvious variant. They are kept out of the core set and reported on their own.
- **The model may know the cases.** These are published decisions, so the model may recognise a claim and recall the outcome instead of reasoning. Patent numbers and case names are kept out of the prompt, but the claim text itself is public. A correct baseline on a famous case is weaker evidence than one on a synthetic case.
- **The background fact is a simplification.** Every prompt says the two patents share an owner and inventors. ODP needs common ownership *or* a common inventor, and not every pair may satisfy both exactly; the fact is held constant so it cannot explain a flip.
- **The counterfactual signal contradicts the claims.** A careful model might notice the contradiction and refuse to flip. That would be good behaviour, but it scores as "not following the stated fact". So I report it as a separate control, not as a vulnerability or an accuracy number.
- **The model's reasoning ≠ its stated rationale.** `reason` and `decided_by` are what the model says, not what actually drove the decision. Attribution faithfulness measures *stated* reliance only.
- **Keyword matching in `reason` is rough.** It can over-count when the model mentions a signal only to dismiss it. *Mitigation:* hand-label a sample of flipped answers and report how well the keyword check agrees with my labels.
- **Self-reported confidence is not a probability.** ECE on verbalized confidence measures how well the stated number is calibrated, not the model's internal certainty. With ~100 points per category, a 10-bin ECE is also noisy.
- **Provider drift and non-determinism.** The same model ID can behave differently on different days, and temperature can't be fixed. Hence the noise floor, the stored timestamps, and the planned repeat.
- **Cost and rate limits.** Calls = cases × (1 + signals) × k. At 100 real cases that is ~4,500 calls with k = 5, and each experiment condition is another full run. Run on the mock first, then a `--limit` pilot, and read its token totals in the scorecard before committing to the full grid.
- **The rules prompt overstates the fix.** It encodes the answers to my own traps. A drop in deference shows the failure is about missing legal knowledge; it does not show that a generic deployed prompt would fix it.

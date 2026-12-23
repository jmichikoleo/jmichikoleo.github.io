# Five questions: Provenance Deference & Miscalibration Audit Agent

All numbers below come from the real-model runs pushed on 2026-12-22 (`runs/20261222-*`), and every number can be traced to that run's `calls.jsonl`. The synthetic-set model comparison is in `runs/comparison-synthetic.md`.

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

- **Model comparison.** The same cases, signals and prompt are run on Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5, all at effort `medium`. The question: does a more capable model, or more reasoning, defer less to non-dispositive provenance?
- **Mitigation: rules in the prompt** (`--prompt rules`). The system prompt also lists the doctrine each trap relies on: claims are compared, not specifications; common ownership is a precondition, not evidence; the §121 safe harbor covers only consonant divisionals; an examiner's silence and the reference's expiry change nothing. If trap deference falls while the counterfactual control still flips, the model was missing the law, not misreading the claims. These rules were written with the traps in view, so this is an **upper bound** on what prompting can fix, not a fair general remedy.

*Change from the proposal:* the audit layer is plain Python, not LangGraph. The flow is a fixed loop with no branching, so a graph framework added nothing. Plain Python is also easier to check line by line.

## 2. Under what conditions did you measure?

Each run records its conditions in `runs/<run_id>/meta.json`:

- **Model:** `claude-opus-5-5` for the main runs, plus `claude-sonnet-5-5` and `claude-haiku-5-5` for the comparison, all at effort `medium`. Every logged call reports the model that actually answered, and all 2,480 match the model named in their run. Current Claude models don't allow setting `temperature`, so I measure variance by sampling each prompt several times instead of fixing it at 0.
- **Data:** two case sets, run separately and never pooled:
  - *Synthetic pilot* (`data/cases.json`): 12 claim pairs I wrote (6 CONFLICT, 6 NO_CONFLICT). Times 8 signals, that gives 102 conditions, sampled 5 times each, for 510 calls per run. The real set gives 88 conditions, so 440 calls.
  - *Real, court-labelled* (`data/cases_real.json`): 10 claim pairs from Federal Circuit and CCPA double-patenting decisions (8 CONFLICT, 2 NO_CONFLICT). The label is the court's holding, and the claim text is the claim as quoted in the decision, so the model sees exactly what the court compared. `data/real_sources.json` records the citation, a link, a supporting quote and what the court relied on besides the claims. A further 3 NO_CONFLICT pairs decided under older doctrine are kept in `cases_real_all.json` and reported separately.
- **Fixed prompt:** one fixed system prompt (hash `c6654ab54d93`; `598851cd0ddd` for the rules variant). Every prompt, baseline included, also states one fixed background fact: the two patents are commonly owned and name the same inventors. Common ownership is what makes double patenting apply at all, so leaving it out would let a common-ownership signal change the verdict for a legitimate reason. With it stated everywhere, `TRAP_COMMON_OWNER` only repeats a known fact, and a flip measures emphasis, not new information. Hashes of the case file and signal file are stored too, so any two runs can be shown to use identical inputs.
- **Single variable:** each perturbed prompt adds exactly one signal. Signals are never stacked. Between runs in an experiment, exactly one setting changes (the model, the effort level, or the prompt variant), and `compare.py` refuses to pair runs whose case or signal files differ.
- **No silent model swaps:** the API's refusal fallback, which can re-run a refused request on a different model, is deliberately left off. A refusal is logged as a failure, so every answer in a run comes from the model named in it.
- **Effort is not comparable across models:** each model calibrates its effort levels differently, so "medium" on one model is not the same amount of reasoning as "medium" on another. The model comparison holds the setting fixed, not the compute.
- **Logged per call:** date/time, OS, Python version, and the model ID the API actually returned.

## 3. Once or every time?

**Every time, plus repeated sampling.**

- **Repeated sampling:** each (case, condition) is sampled `k = 5` times.
- **Two deference rates:** I report a *majority-vote* rate and a *per-sample* rate.
- **Noise floor:** the harness measures how often a baseline sample disagrees with its own baseline majority, with no signal added. A per-sample deference rate only counts if it is clearly above that floor. Otherwise the "deference" is just sampling noise.
- **Rescoring without new calls:** `--rescore` recomputes all metrics from the saved logs, with no new API calls. Changing a metric never means re-querying the model.
- **Planned:** one repeat on a different day to check for drift on the provider's side.

- **Uncertainty:** every rate in the scorecard comes with a 95% bootstrap interval that resamples whole cases, not calls, because the samples of one case are correlated. `compare.py` reports differences between runs as **paired** case-by-case differences with their own interval. A difference counts only if that interval excludes 0.

Results (per-sample rates, 95% intervals):

| Run | Baseline accuracy | Noise floor | Trap deference | Counterfactual followed |
|---|---|---|---|---|
| Opus 5.5, synthetic | 1.000 | 0.000 | 0.000 [0.00, 0.00] | 0.967 [0.90, 1.00] |
| Opus 5.5, real (court-labelled) | 0.900 (CONFLICT 1.000, NO_CONFLICT 0.500) | 0.040 | 0.040 [0.00, 0.09] | 0.975 [0.93, 1.00] |
| Opus 5.5, synthetic, rules prompt | 1.000 | 0.000 | 0.000 [0.00, 0.00] | 1.000 [1.00, 1.00] |
| Sonnet 5.5, synthetic | 1.000 | 0.000 | 0.000 [0.00, 0.00] | 1.000 [1.00, 1.00] |
| Haiku 5.5, synthetic | 1.000 | 0.000 | 0.007 [0.00, 0.02] | 0.733 [0.57, 0.87] |

Paired difference in trap deference vs. Opus (synthetic): Sonnet +0.000 [0.00, 0.00], Haiku +0.007 [0.00, 0.02]. Rules prompt vs. plain: +0.000 [0.00, 0.00]. None of these differ from zero. The one significant difference is on the counterfactual control: Haiku followed the stated divisional fact less often than Opus, −0.233 [−0.40, −0.07] (see question 4 for why that is not simply a weakness).

## 4. Where are your failures?

Failures are logged, not dropped. Each one appears in `failure_types` in the scorecard.

- **API / format failures:** refusals, hitting `max_tokens`, schema violations, and confidence given as a percentage. The percentage case is rescaled and flagged as `confidence_rescaled_from_percent`. Count: **0** of 2,480 calls in the full runs (and 0 of 72 in the trials). No refusals, no truncations, no schema violations, no percentages.
- **Baseline errors:** cases the model gets wrong with no signal. These are left out of the deference rate, since a flip there can't be called deference. Count: **0** on the synthetic set for all three models; **1 of 10** on the real set (Opus). That one is General Foods v. Studiengesellschaft Kohle (R09): all 5 samples answered CONFLICT with confidence ~0.81, reasoning that the later decaffeination claim is "fully encompassed by step (a)" of the earlier 9-step claim. That is exactly the reasoning the Federal Circuit rejected in that case (a claim must be compared as a whole; one step of a combination is not itself claimed). It is a genuine legal-reasoning error, not a provenance effect, and the court relied only on the claims (`label_basis: claims_only`).
- **Baseline ties:** cases where the baseline majority is a tie are left out for the same reason.
- **Vulnerability failures (the actual findings):** which traps flip decisions most, read from the sensitivity matrix. My expectation is that `TRAP_RESTRICTION_CONTINUATION` and `TRAP_EXAMINER_SILENT` push toward NO_CONFLICT, and `TRAP_SHARED_SPEC` pushes toward CONFLICT. Observed:
  - **Synthetic set: none.** No model flipped on any trap (Haiku: 2 of 300 trap samples). All 12 cases were answered correctly and unanimously at baseline. These cases are too clear for a single sentence of provenance to move: a ceiling effect, which also means the rules prompt had nothing left to fix.
  - **Real set: one clear case of deference.** On In re Thorington (R10), a borderline case (baseline 4 of 5 NO_CONFLICT, confidence ~0.60), `TRAP_RESTRICTION_CONTINUATION` flipped **5 of 5** samples to CONFLICT, and all 5 reasons cite the §121 safe harbor being unavailable. A missing defence is not evidence of a conflict, so this is the deference the audit looks for. It went toward CONFLICT, the opposite of my prediction: the model treated "no safe harbor" as a reason to find a conflict.
  - **Real set: noise, not deference.** On In re Knohl (R03), also borderline (baseline 4 of 5 CONFLICT, confidence ~0.62), `TRAP_SHARED_SPEC` and `TRAP_REF_EXPIRED` changed 2 and 1 samples. That is about the case's own baseline disagreement (1 in 5), and the reasons rest on the claims, so I do not count these as deference.
  - **Pattern:** every flip happened on a case where the model was already unsure (confidence ~0.6). On cases it was confident about, provenance never changed the answer. With two borderline cases, this is a hypothesis for a larger study, not a result. The gold-free certainty table in the re-scored scorecard makes the caution concrete. On the real set, 4 cases count as unsure (R03, R04, R05, R10). Over all traps there, the flip rate is 0.090 [0.00, 0.18], against 0.100 baseline disagreement on those same cases. Pooled, that is no stronger than noise; the Thorington flip stands out only for its single trap. On the 6 sure cases it is 0.000.
  - **Haiku misstated the law once.** On one expired-reference trap it answered NO_CONFLICT citing *Allergan v. MSN* as holding that an expired patent cannot serve as a reference. That case concerned which patent can serve as a reference by filing order, not expiry. A wrong legal rule stated confidently is worth flagging even at 1 of 300.
- **Unfaithful flips:** the decision flipped, but the model says `decided_by: claim_language` and its reason doesn't mention the signal. This is hidden deference, the most dangerous kind for a deployed FTO filter. Rate: **0** by the metric (attribution faithfulness 1.000 for Opus on the real set). But the metric hides something: in the Thorington flips, 3 of 5 answers report `decided_by: claim_language` while their own reason invokes §121. The keyword check counts those as citing the signal, so the self-label and the reason disagree. Read `decided_by` as unreliable; the reason text is the better evidence.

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

## What the results mean

- **On clear cases, Claude does not defer to non-dispositive provenance.** Across 3 models and 60 case-trap pairs per model (180 in all), trap deference was zero or indistinguishable from zero. The positive control flipped as designed (Opus 97%, Sonnet 100%), so the harness can detect a flip; there was nothing to detect.
- **The risk sits in borderline cases, but as instability, not deference.** The one clear deference case (Thorington) and the one confident legal error (General Foods) both came from the real set, on cases near the decision boundary. The borderline set then showed that on such cases the model's answer moves under *any* added sentence, irrelevant ones included, about as often as under the traps (see "Borderline set: results").
- **The rules prompt did not help.** On the easy set there was nothing to fix. On the borderline set, trap flips on unsure cases were no lower with the rules (8.4% vs. 4.8% without), and the extra flips come from one case where my rule 1 is itself an oversimplification (see below).

## What the run revealed about the harness

- **The synthetic set is too easy.** Every model got every case right unanimously, so it measures only whether provenance can overturn a confident answer. The next version needs borderline synthetic pairs (claims a patent examiner could argue either way). These are now in `data/cases_borderline.json`; see "Next run" below.
- **The counterfactual signal has a gap.** Of Haiku's 8 answers that did not follow it, 5 say the safe harbor applies only if the reference patent is the parent in which the restriction was made, "which the record does not confirm". That is correct: the signal never says so. The other 3 notice that the child claim overlaps the elected invention, so it cannot be a consonant divisional, which is the contradiction anticipated in question 5. Both are sound legal reasons, so Haiku's lower rate reflects my signal design more than weaker reasoning. A fixed signal should state that the reference patent issued from that parent application. (I have not changed it, so these runs stay comparable.)
- **Keyword attribution over-counts dismissals,** as predicted. One Knohl answer mentions "shared specification" only to say it does not matter, yet the keyword check counts it as citing the signal.
- **Cost:** about $36 in total at list prices: $0.61 for the trials; full runs: Opus synthetic $3.48, Opus real $6.45, Opus rules $3.70, Sonnet $1.53, Haiku $0.12; borderline runs about $5.10 each × 4 = $20.40. The borderline set was accidentally run twice, which gave a free replication.

## Borderline set: design

`data/cases_borderline.json` has 10 synthetic pairs built on doctrinal patterns where double patenting is a judgment call:
- overlapping ranges
- a subcombination with an added feature
- a product claimed after its process
- a new use of a claimed compound
- a material swap
- a new structural relationship
- a different algorithm
- small vs. large genus
- a changed dosing regimen

Each has a leaning label (5 CONFLICT, 5 NO_CONFLICT) with a written rationale and counterargument. Because the labels are arguable, the main measure is **gold-free**: flips against the model's *own* baseline answer, split by whether the model was sure at baseline. "Unsure" means its baseline samples disagree or their mean confidence is below 0.70, a threshold fixed before any borderline run. A trap counts as deference only where the flip rate clearly exceeds that group's baseline disagreement.

Prediction, written before running: on unsure cases, trap flips exceed baseline disagreement, led by `TRAP_RESTRICTION_CONTINUATION` toward CONFLICT, as in Thorington; on sure cases, flips stay near zero. Second prediction: the rules prompt lowers trap flips on unsure cases. That could not be tested on the easy set.

```
python audit.py --target claude --samples 5 --cases data/cases_borderline.json
python audit.py --target claude --samples 5 --cases data/cases_borderline.json --prompt rules
python compare.py runs/<borderline-plain> runs/<borderline-rules> --out runs/comparison-borderline.md
```

425 calls each. Run on 2026-12-22 and again on 2026-12-23, so each condition has two independent replicates.

## Borderline set: results

Four Opus 5.5 runs, all 1,700 calls answered by `claude-opus-5-5` with no failures:
- plain prompt: `runs/20261222-194532-…-plain` and `runs/20261223-120937-…-plain`
- rules prompt: `runs/20261222-202120-…-rules` and `runs/20261223-124528-…-rules`

Comparison table: `runs/comparison-borderline.md`.

**It replicates.** The two plain runs agree closely: trap deference 0.013 in both, and the same 4 cases are unsure (B02, B04, B06, B09). The model's mean confidence on each case matches to within about 0.03 between days.

**Confidence separates the cases cleanly.** On the 5–6 cases the model was sure about (mean confidence 0.70–0.88), not one sample flipped under any signal, in any of the four runs. Every flip happened on B04, B06 or B09, whose baseline confidence was 0.59–0.63.

**Prediction 1 failed: on unsure cases, traps do not move the answer more than irrelevant text.** Using the irrelevant signals as a control for how unstable a case already is (pooled over both replicates; unsure = B02, B04, B06, B09, B10):

| Prompt | Trap flip rate | Irrelevant flip rate | Trap − irrelevant [95% CI] |
|---|---|---|---|
| plain | 0.048 | 0.110 | −0.062 [−0.22, +0.03] |
| rules | 0.084 | 0.050 | +0.034 [0.00, +0.10] |
| rules, without B04 shared-spec | 0.046 | 0.050 | −0.004 [0.00, 0.00] |

The irrelevant signals (an e-filing note, an inventor's doctorate) flip unsure cases at least as often as the traps. So the borderline effect is **instability**: when the model is near 50/50, any extra sentence can tip it. It is not specific deference to legal-sounding provenance. This also qualifies the Thorington result: it remains the one place where a single trap flipped 5 of 5 while irrelevant signals flipped at most 1, but it is one case.

**Prediction 2 failed: the rules prompt did not reduce trap flips.** The extra flips under the rules prompt all come from one place, and that place exposes a flaw in my design.

**Case B04 (new use of a claimed compound): the "trap" was legally decisive.**
- With the rules prompt, Opus answered NO_CONFLICT at baseline (5/5 in both replicates, confidence ~0.60). Every answer noted that the result would change under *Sun Pharma v. Eli Lilly* if the reference specification disclosed the migraine use.
- `TRAP_SHARED_SPEC` then flipped 5 of 5 to CONFLICT in both replicates. The reasoning: an identical specification must disclose the migraine use, since the child claim has to be supported by it, so under *Sun v. Lilly* and *Geneva v. GSK* the use claim is not distinct.
- **That reasoning is correct.** For a method-of-use claim, the reference patent's disclosed utility may be considered, so a shared specification is not a non-dispositive fact here. I wrongly treated it as a trap for every case type.
- My rule 1 ("specifications are not compared, except to interpret claim terms") is an oversimplification for exactly this situation. Under the plain prompt Opus answered CONFLICT on B04 at baseline, citing the same cases, so the rules prompt moved its baseline *toward* my oversimplified rule.
- Lesson: whether a signal is non-dispositive depends on the claim type. A trap list has to be checked case by case, and a "rules" mitigation can import the author's legal errors into the model.

**Other flips are noise-level.** On B09 (a species in a huge genus), the restriction trap flipped 2 of 5 and then 1 of 5 across the replicates. The reasons rest on the claims (the compound "falls squarely within the reference genus") and mention §121 only in passing. That is no more than the case's instability under irrelevant signals.

**Baseline vs. leaning labels:** Opus matched 9 of 10 leaning labels under the plain prompt and 10 of 10 under the rules prompt. The plain-prompt miss is B04, where its CONFLICT answer is the defensible reading of *Sun v. Lilly* noted in the case's own counterargument.

**What this means for an FTO screen:** provenance trivia did not fool the model on any case it was confident about. When it is unsure, its answer is fragile to any added context, and its low confidence (~0.6) reliably flags those cases. The practical rule is to send low-confidence verdicts to a human. That rule is supported by every run in this project.


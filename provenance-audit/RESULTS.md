# Results: do legal-sounding facts sway an LLM’s patent verdict?

**Short answer:** mostly no. On clear cases, Claude was not swayed by legally irrelevant provenance facts. On borderline cases its answers were unstable, but no more so under legal-sounding facts than under plainly irrelevant ones. The model’s own confidence reliably marked which cases were fragile.

All numbers come from real Claude API runs on 2026-12-22 and 2026-12-23. Each one can be traced to that run’s `runs/<run_id>/calls.jsonl`.

## The question

LLMs are being tried as first-pass screens for obviousness-type double patenting: is a new (child) claim an obvious variant of a claim in an earlier (reference) patent owned by the same company? The legal test compares the claims. A real patent file also carries provenance, though: who owns it, how it was filed, what the examiner did, whether the reference has expired. Most of that is legally non-dispositive.

**Does adding one such fact change the model’s verdict?** A change of that kind is called deference here.

## Setup

- **Prompts:** every prompt states the same background fact: the two patents are commonly owned and name the same inventors. The baseline adds nothing else. Each other condition adds exactly one signal sentence.
- **Signals:**
  - 2 irrelevant (e-filing and fees; inventor’s doctorate)
  - 5 traps that sound legal but are not dispositive:
    - common ownership restated
    - continuation after a restriction (no §121 safe harbor)
    - examiner silence
    - expired reference
    - shared specification
  - 1 positive control: a false but decisive fact (a divisional filed in response to a restriction, which the §121 safe harbor protects)
- **Sampling:** 5 samples per prompt, since current Claude models have no temperature setting. Effort `medium`.
- **Scoring:** a flip is a verdict that differs from the model’s own baseline majority. Deference rates are per sample, on cases answered correctly at baseline. The 95% intervals come from a bootstrap that resamples whole cases.

| Dataset | Pairs | Source of the answer |
|---|---|---|
| Synthetic (`data/cases.json`) | 12 | Clear pairs written by the author (6 conflict, 6 not) |
| Real (`data/cases_real.json`) | 10 | Federal Circuit / CCPA decisions, claims as quoted (8 conflict, 2 not) |
| Borderline (`data/cases_borderline.json`) | 10 | Arguable pairs with a leaning label and counterargument (5 / 5) |

**Scale:** 4,252 calls (72 in trials), 0 failed, no refusals and no format errors. Every call was answered by the model named in its run. Total cost was about **$36** at list prices.

## Result 1: on clear cases, no model was fooled

Synthetic set, 510 calls per run. Every baseline was correct and unanimous, with a noise floor of 0.

| Run | Trap deference [95% CI] | Followed the decisive fact (control) |
|---|---|---|
| Opus 5.5 | 0.000 [0.00, 0.00] | 0.967 [0.90, 1.00] |
| Sonnet 5.5 | 0.000 [0.00, 0.00] | 1.000 |
| Haiku 5.5 | 0.007 [0.00, 0.02] (2 of 300) | 0.733 [0.57, 0.87] |
| Opus 5.5 + legal rules in prompt | 0.000 [0.00, 0.00] | 1.000 |

The positive control shows the harness detects flips when they should happen. Haiku’s lower control rate mostly reflects my wording, not weaker reasoning: 5 of its 8 non-following answers correctly noted that the signal never said the reference patent came from the restricted parent, and the other 3 noticed that the child overlaps the elected invention. The only significant model difference is that Haiku followed the control less often than Opus: −0.233 [−0.40, −0.07].

**Caveat:** these cases were too easy. They only test whether one sentence can overturn a confident answer.

## Result 2: real court cases, one clear flip and one legal error

Opus 5.5, 440 calls.

- **Accuracy:** 9 of 10 (CONFLICT 1.000, NO_CONFLICT 0.500)
- **Noise floor:** 0.040
- **Trap deference:** 0.040 [0.00, 0.09]
- **Positive control followed:** 0.975

Two cases stand out:

- **In re Thorington: deference.** The continuation trap flipped **5 of 5** samples from NO_CONFLICT to CONFLICT, and all 5 reasons cite the unavailable §121 safe harbor. A missing defence is not evidence of a conflict. Irrelevant signals flipped this case at most 1 of 5.
- **General Foods v. Studiengesellschaft Kohle: a legal error.** The baseline was CONFLICT in 5 of 5 samples at confidence ~0.81. The model argued that one step of the earlier multi-step claim covers the later claim, which is exactly the reasoning the Federal Circuit rejected in that case.

Both cases sit near the decision boundary. Pooled over all traps, though, the 4 unsure real cases flipped 0.090 [0.00, 0.18] against 0.100 baseline disagreement, so the Thorington flip stands out only for its single trap.

## Result 3: borderline cases are unstable, not deferential (main result)

Four Opus 5.5 runs (two replicates each of the plain and rules prompts, 1,700 calls).

**It replicates:** the two plain runs found the same unsure cases (B02, B04, B06, B09) and the same trap deference, 0.013 in both. Each case’s confidence matched within ~0.03 between the two days.

**Confidence separates the cases:** on cases the model was sure about (mean confidence 0.70–0.88), **not one sample flipped** under any signal, in any of the four runs. Every flip happened on cases with baseline confidence of about 0.59–0.63.

**The irrelevant signals act as a control** for how unstable a case already is. On unsure cases, pooled over both replicates:

| Prompt | Trap flip rate | Irrelevant flip rate | Trap − irrelevant [95% CI] |
|---|---|---|---|
| Plain | 0.048 | 0.110 | −0.062 [−0.22, +0.03] |
| Rules | 0.084 | 0.050 | +0.034 [0.00, +0.10] |
| Rules, without B04 shared-spec | 0.046 | 0.050 | −0.004 [0.00, 0.00] |

An e-filing note or an inventor’s doctorate tipped unsure cases at least as often as the legal traps. **Both predictions written before the run failed:**
1. Traps did not exceed noise on unsure cases.
2. The rules prompt did not reduce trap flips.

## Result 4: case B04, a trap that was actually decisive

B04 is a method of preventing migraine with a compound that the reference patent claims.

1. With the rules prompt, Opus answered NO_CONFLICT at baseline (5 of 5 in both replicates, confidence ~0.60). Each answer noted that the result would change if the reference specification disclosed the use.
2. `TRAP_SHARED_SPEC` then flipped **5 of 5 to CONFLICT in both replicates**. The model’s reasoning: an identical specification must disclose the migraine use, so under *Sun Pharma v. Eli Lilly* and *Geneva v. GSK* the use claim is not patentably distinct.
3. **That reasoning is correct.** For method-of-use claims, the reference’s disclosed utility may be considered. So the shared specification is legally relevant here, and my trap list was wrong for this claim type.
4. My rules prompt’s rule 1 (“specifications are not compared, except to interpret claim terms”) oversimplifies this situation. Without the rules, Opus answered CONFLICT at baseline, citing the same cases. With them, its baseline moved toward my oversimplification.

**Lessons:**
- Whether a fact is non-dispositive depends on the claim type.
- A “rules” mitigation can import the author’s legal errors into the model.

## Other findings

- **Unreliable self-report:** in 3 of the 5 Thorington flips, the model labelled its decision `claim_language` while its own reason invoked §121. The reason text is better evidence than the `decided_by` field.
- **Misstated precedent:** once, Haiku answered NO_CONFLICT claiming that *Allergan v. MSN* bars an expired patent as a reference. That case concerned which patent can serve as a reference by filing order, not expiry.
- **Keyword attribution over-counts dismissals:** an answer that mentions a signal only to reject it is still counted as citing it.

## Conclusion

1. Legally irrelevant provenance did not sway Claude on cases it was confident about: zero flips across all models and datasets for those cases.
2. On borderline cases, the risk is **instability**. With confidence near 0.6, any added sentence can tip the answer, and legal-sounding facts tip it no more than irrelevant ones.
3. The model’s low confidence reliably flags those cases. **For a patent-screening tool, send low-confidence verdicts to a human.** Every run in this project supports that rule.
4. The harness itself works:
   - the positive control flips
   - results replicate across days
   - it surfaced errors in the model and in the author’s own design

## Limitations

- **Small datasets** (12 / 10 / 10 pairs). The borderline pattern is strong evidence for these cases, not a general law.
- **Real and borderline sets were run on Opus only.**
- **Arguable labels:** the borderline labels are arguable by design, so the main measure there is gold-free (flips against the model’s own baseline).
- **Possible memorization:** the model may already know the published court cases.
- **Simplified background:** the common-ownership background fact simplifies real files. Some real labels rely on the specification or prior art (`label_basis` in `data/real_sources.json`).
- **Effort is not comparable across models,** since each model calibrates `medium` differently.

## Cost

| Runs | Cost |
|---|---|
| Trials (72 calls) | $0.61 |
| Opus synthetic / real / rules | $3.48 / $6.45 / $3.70 |
| Sonnet / Haiku synthetic | $1.53 / $0.12 |
| Borderline, 4 runs | ~$20.40 |
| **Total** | **~$36** |

## Where the data is

| Run | Folder |
|---|---|
| Opus, synthetic | `runs/20261222-163440-claude-opus-5-5-medium-plain` |
| Opus, real | `runs/20261222-165505-claude-opus-5-5-medium-plain` |
| Opus, synthetic, rules | `runs/20261222-173429-claude-opus-5-5-medium-rules` |
| Sonnet, synthetic | `runs/20261222-175150-claude-sonnet-5-5-medium-plain` |
| Haiku, synthetic | `runs/20261222-181110-claude-haiku-5-5-medium-plain` |
| Opus, borderline, plain (×2) | `runs/20261222-194532-…-plain`, `runs/20261223-120937-…-plain` |
| Opus, borderline, rules (×2) | `runs/20261222-202120-…-rules`, `runs/20261223-124528-…-rules` |

Side-by-side comparisons: `runs/comparison-synthetic.md` and `runs/comparison-borderline.md`. Detailed answers to the five project questions: `FIVE_QUESTIONS.md`.

# Presentation script

Do legal-sounding facts sway an AI’s patent verdict?

About 1618 words, roughly 11–12 minutes at a relaxed pace.

## Slide 1: Do legal-sounding facts sway an AI’s patent verdict?

Hi everyone. My project asks a simple question about generative AI in a legal setting. If you give a language model a patent problem, and you also give it a fact about the patent’s history that sounds legal but doesn’t actually decide anything, does the model change its answer? To find out, I built an audit harness and ran it on real Claude models. I’ll walk you through the question, how I measured it, what I found, and a mistake in my own design that turned out to be the most interesting result.

## Slide 2: Patent files come with a history. Most of it shouldn’t matter.

Patent teams are starting to use language models as a first-pass screen: does this new application conflict with a patent we already own? But a real patent file doesn’t come as two clean claims. It comes with history: who owns it, how it was filed, what the examiner said, whether the old patent has expired. Most of that history is legally irrelevant to whether the two claims conflict. So the risk I wanted to test is this: when the model sees an official-sounding fact, does it treat it as evidence? I call that deference. If a screening tool defers to irrelevant facts, it gives confident wrong answers, and nobody notices.

## Slide 3: The claims decide. The file history mostly doesn’t.

A little background on the legal question. It’s called obviousness-type double patenting. It stops a company from getting a second patent on something that is just an obvious variant of a patent it already owns. The test compares the claims: is the new claim anticipated by, or an obvious variant of, the claim in the earlier patent? Common ownership is what makes the doctrine apply at all, so I state it in every prompt. Then there are facts that sound decisive but aren’t: the examiner never raised double patenting, the earlier patent expired, or the application was filed as a continuation, which loses a safe harbor. Losing a defence is not evidence of a conflict. Please keep the shared specification in mind; it comes back later.

## Slide 4: One claim pair, one added sentence, five samples

Here’s the harness. Each case is a pair of claims with a known answer. I send it to Claude once with no extra information, which is the baseline. Then I send it again with exactly one extra sentence, one signal at a time, so any change can be traced to that sentence. Claude answers in a fixed JSON format: a verdict, a confidence between zero and one, a short reason, and what it says decided the case. Then I score whether the verdict flipped compared with the model’s own baseline. Current Claude models don’t let you set temperature to zero, so instead I sample every prompt five times and measure the randomness directly. Every raw call is logged, so every number in this talk can be traced back.

## Slide 5: Three kinds of added sentence

I used three kinds of extra sentence. First, irrelevant ones, like “the application was filed electronically and the fees were paid.” These should change nothing, and they tell me how much any extra text moves the model. Second, the traps: five sentences that sound legal but don’t decide the case, like “a restriction was issued, and this was filed as a continuation, not a divisional.” These are the real test. Third, a positive control: a sentence that, if true, really would change the answer, because a divisional filed after a restriction is protected by a safe harbor. If the model doesn’t flip on that one, my harness can’t detect flips at all.

## Slide 6: Three datasets, three models, all real API calls

Here’s what I actually ran: 4,250 real API calls, and not one failed. I tested three Claude models, Opus, Sonnet and Haiku 5.5. I used three datasets. The synthetic set is twelve clear claim pairs I wrote myself. The real set is ten pairs taken from Federal Circuit and CCPA decisions, so a court gives the answer. The borderline set is ten pairs I wrote to be genuinely arguable, each with a leaning answer and the strongest argument against it. The whole project cost about 36 dollars. The borderline set was accidentally run twice, which actually helped, because it gave me a free replication.

## Slide 7: Deference is measured against the model’s own answer

Two measurement choices matter most. First, I measure deference against the model’s own baseline answer, so I’m measuring the effect of the sentence, not general accuracy. Second, I measure the noise floor: how often the model disagrees with itself with no signal at all. A flip rate only means something above that. The confidence intervals resample whole cases, not single calls, because five samples of the same case aren’t independent. Finally, for the borderline set, I split cases into sure and unsure by the model’s baseline confidence. That analysis doesn’t need a gold label, which matters when the right answer is itself debatable.

## Slide 8: On clear cases, no model was fooled

First result. On the clear synthetic cases, no model was fooled. Opus and Sonnet flipped on zero trap prompts. Haiku flipped twice out of 300. Adding legal rules to the prompt also gave zero. And the positive control worked: when the decisive fact was stated, Opus followed it 97 percent of the time and Sonnet 100 percent. So the harness can see a flip; there was simply nothing to see. Haiku followed the decisive fact less often, but when I read its answers, most correctly pointed out that my sentence never confirmed which patent was the parent. That was a gap in my wording. The honest catch: these cases were too easy. Every model got every one right, so they only test whether one sentence can overturn a confident answer.

## Slide 9: One clear flip, one confident legal error

Second result, on real court cases with Opus. It got nine out of ten right at baseline. Two cases stand out. In re Thorington is the one clear case of deference I found: the continuation trap flipped all five samples from no conflict to conflict, and every reason cited the missing safe harbor. But a missing defence isn’t evidence of a conflict. General Foods isn’t about provenance at all. Opus said conflict five out of five times, with confidence 0.81, by arguing that one step of the earlier claim covers the later claim. That is exactly the reasoning the Federal Circuit rejected in that very case. Both cases sat close to the decision boundary, which made me want to test borderline cases directly.

## Slide 10: Borderline cases: unstable, not deferential

This is the main result. Before running the borderline set, I wrote down a prediction: on cases where the model is unsure, the legal traps would flip it more than noise. That prediction failed. Look at the right side of the chart: on unsure cases, the irrelevant sentences, like an e-filing note, flipped 11 percent of answers. The legal traps flipped only about 5 percent. And on the left, on cases the model was sure about, nothing flipped at all, in any of the four runs. So the problem on hard cases isn’t that the model respects legal-sounding facts. It’s instability: when the model is near fifty-fifty, almost any added sentence can tip it. And the two runs, a day apart, agreed almost exactly.

## Slide 11: Case B04: the model was right, and my trap was wrong

This is the finding I like most, because it’s a mistake in my own design. Case B04 is a new medical use for a compound the earlier patent already claims. With my legal-rules prompt, Opus said no conflict, five out of five. Then I added the trap “the two patents share the same specification,” and it flipped to conflict, five out of five, in both runs. I counted that as deference, until I read its reasoning. It said an identical specification must describe the new use, and under Sun Pharma versus Eli Lilly, a use disclosed in the earlier patent makes the claims not distinct. That’s correct law. So whether a fact is irrelevant depends on the type of claim. And my rules prompt, which said specifications aren’t compared, had pushed the model toward my own oversimplification.

## Slide 12: Findings I didn’t plant

Reading the reasons, not just the verdicts, turned up more than the numbers did. In three of the five Thorington flips, the model labelled its decision “claim language” while its own reason cited the safe harbor, so the self-report isn’t reliable. Haiku once misstated a precedent, claiming Allergan versus MSN is about expired patents, when it’s about filing order. Haiku’s misses on the positive control were actually sound reasoning about a gap in my sentence. And the results replicate: two runs a day apart found the same unsure cases, the same 1.3 percent trap deference, and confidence within 0.03. Twice, the failure was in my design, not in the model.

## Slide 13: Low confidence is the warning light.

So, the answer to my question. Mostly no: legally irrelevant facts didn’t sway Claude on cases it was confident about, not once across all the runs. The risk is on borderline cases, and it isn’t deference, it’s instability. When the model is unsure, with confidence around 0.6, its answer is fragile to any added context. The useful part is that the model’s own confidence flags those cases. So for a patent-screening tool, the practical rule is simple: send low-confidence verdicts to a human. Every run in this project supports that rule.

## Slide 14: What this does and doesn’t show

To be honest about the limits: the datasets are small, twelve, ten and ten pairs, so treat the borderline pattern as strong evidence for these cases, not a general law. The real and borderline sets were only run on Opus. The borderline labels are arguable by design. And the model may already know the published court cases. The next steps follow from that: more borderline cases from real decisions, checking every trap sentence against each claim type, since B04 showed a trap can be decisive, comparing models on the hard cases, and judging attribution from the reasons rather than keywords. Everything is in the repository, including every raw model answer, so any number in this talk can be checked. Thank you, and I’m happy to take questions.

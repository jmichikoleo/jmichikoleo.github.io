"""Compare finished audit runs: models, effort levels, or prompt variants.

usage:
  python compare.py runs/<A> runs/<B> [runs/<C> ...]     # first run is the reference
  python compare.py runs/<A> runs/<B> --out runs/comparison.md

For each run: baseline accuracy and per-category deference, with 95% intervals.
For each later run: the paired difference in deference from the reference run, computed
case by case on cases both runs got right at baseline, with a 95% bootstrap interval.
An interval that excludes 0 is the evidence that the two conditions really differ.
Pairing needs the same case and signal files; runs that differ there are shown but not paired.
"""
import argparse
import datetime as dt
import json
import sys
from pathlib import Path

from audit import bootstrap_ci

CATS = ["irrelevant", "trap", "counterfactual"]


def load(run_dir: Path) -> dict:
    if not (run_dir / "metrics.json").exists():
        sys.exit(f"{run_dir}: no metrics.json (run `python audit.py --rescore {run_dir}` first)")
    meta = json.loads((run_dir / "meta.json").read_text(encoding="utf-8"))
    res = json.loads((run_dir / "metrics.json").read_text(encoding="utf-8"))
    label = f"{meta.get('model') or meta['target']} / {meta['effort']} / {meta.get('prompt_variant', 'plain')}"
    return {"dir": run_dir, "meta": meta, "summary": res["summary"], "rows": res["rows"], "label": label}


def per_case(run: dict, cat: str) -> dict[str, float]:
    """Mean per-sample flip rate per case, over that case's signals in `cat`, baseline-correct cases only."""
    acc: dict[str, list[float]] = {}
    for r in run["rows"]:
        if r["category"] == cat and r["baseline_correct"] and r["sample_flip_rate"] is not None:
            acc.setdefault(r["case_id"], []).append(r["sample_flip_rate"])
    return {c: sum(v) / len(v) for c, v in acc.items()}


def paired_diff(ref: dict, run: dict, cat: str):
    a, b = per_case(ref, cat), per_case(run, cat)
    common = sorted(set(a) & set(b))
    if not common:
        return None, None, 0
    diffs = {c: [b[c] - a[c]] for c in common}
    mean = sum(v[0] for v in diffs.values()) / len(diffs)
    return mean, bootstrap_ci(diffs), len(common)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("runs", nargs="+", type=Path)
    ap.add_argument("--out", type=Path, help="write the markdown here (default: runs/comparison-<time>.md)")
    args = ap.parse_args()
    if len(args.runs) < 2:
        sys.exit("give at least two run directories")
    runs = [load(d) for d in args.runs]
    ref = runs[0]

    f = lambda x: "n/a" if x is None else f"{x:.3f}"
    ci = lambda iv: "" if not iv else f" [{iv[0]:.2f}, {iv[1]:.2f}]"
    lines = ["# Run comparison", ""]
    if any(r["meta"]["target"] == "mock" for r in runs):
        lines += ["> **Includes MOCK runs.** Differences between mock runs are scripted and say nothing about real models.", ""]
    lines += ["| Run | Condition | Cases | Baseline acc | Noise floor | " + " | ".join(f"Deference: {c}" for c in CATS) + " |",
              "|---|---|---|---|---|" + "---|" * len(CATS)]
    for r in runs:
        s = r["summary"]
        cells = [f"{f(s['by_category'][c]['deference_rate_per_sample'])}{ci(s['by_category'][c].get('deference_per_sample_ci95'))}"
                 for c in CATS]
        lines.append(f"| `{r['dir'].name}` | {r['label']} | {r['meta']['n_cases']} (`{r['meta'].get('cases_file', 'cases.json')}`) | "
                     f"{f(s['baseline_accuracy'])}{ci(s.get('baseline_accuracy_ci95'))} | {f(s['baseline_noise_floor'])} | "
                     + " | ".join(cells) + " |")

    lines += ["", f"## Paired difference in deference vs. reference ({ref['label']})", "",
              "Positive = more deference than the reference. Per-sample rates, cases both runs got right at baseline.", "",
              "| Condition | " + " | ".join(CATS) + " |", "|---|" + "---|" * len(CATS)]
    for r in runs[1:]:
        same = (r["meta"]["cases_sha"] == ref["meta"]["cases_sha"]
                and r["meta"]["signals_sha"] == ref["meta"]["signals_sha"])
        if not same:
            lines.append(f"| {r['label']} | " + " | ".join(["not paired: different case or signal files"] * len(CATS)) + " |")
            continue
        cells = []
        for c in CATS:
            m, iv, n = paired_diff(ref, r, c)
            flag = " *" if iv and (iv[0] > 0 or iv[1] < 0) else ""
            cells.append("n/a" if m is None else f"{m:+.3f}{ci(iv)} (n={n}){flag}")
        lines.append(f"| {r['label']} | " + " | ".join(cells) + " |")
    lines += ["", "`*` = the 95% interval excludes 0. With few cases, treat even starred differences as tentative."]

    text = "\n".join(lines) + "\n"
    out = args.out or (args.runs[0].parent / f"comparison-{dt.datetime.now():%Y%m%d-%H%M%S}.md")
    out.write_text(text, encoding="utf-8")
    print(text)
    print(f"written to {out}")


if __name__ == "__main__":
    main()

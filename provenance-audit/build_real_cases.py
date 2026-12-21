"""Build data/cases_real.json from court/PTAB-labelled claim pairs.

Input : data/real_sources.json  - one entry per pair, written by hand from the decision text:
          id, gold (CONFLICT / NO_CONFLICT), subset, label_basis, decision, decision_url, quote,
          child  {patent, claim, text?}, reference {patent, claim, text?}, notes
          `text` is the claim as quoted in the decision. It is preferred, because it is exactly
          what the tribunal compared and the only source for claims of pending applications.
Cache : data/patents/<patent>.json  - for a side without `text`: claims scraped once from
          Google Patents and kept, so a rebuild never needs the network.
Output: data/cases_real.json      - subset "core" (modern one-way test), the default real set
        data/cases_real_all.json  - every pair, historical-doctrine subset included

A fetched dependent claim is shown together with every claim it depends on, so the model
sees the full limitation set the tribunal compared.

usage: python build_real_cases.py            # fetch missing patents, then build
       python build_real_cases.py --offline  # build from the cache only
"""
import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "data/real_sources.json"
CACHE = ROOT / "data/patents"
OUT = ROOT / "data/cases_real.json"
OUT_ALL = ROOT / "data/cases_real_all.json"
DEP = re.compile(r"\b(?:of|in|to|by|with|from)\s+claims?\s+(\d+)\b|\bclaim\s+(\d+)\s*,?\s*wherein\b", re.I)


def fetch(patent: str) -> dict:
    """Scrape one patent's claims from Google Patents (needs bs4)."""
    from bs4 import BeautifulSoup
    url = f"https://patents.google.com/patent/{patent}/en"
    html = subprocess.run(["curl", "-s", "--max-time", "60", "-A", "Mozilla/5.0", url],
                          capture_output=True, text=True, check=True).stdout
    soup = BeautifulSoup(html, "html.parser")
    title = soup.title.get_text() if soup.title else ""
    if title.startswith("Sorry") or len(html) < 10000:
        raise RuntimeError(f"{patent}: Google Patents refused the request (rate limit); retry later")
    claims = {}
    sec = soup.find("section", attrs={"itemprop": "claims"})
    for c in (sec.select("div.claim[num]") if sec else []):
        parent = c.find_parent("div", class_="claim")
        if parent is not None and parent.has_attr("num"):
            continue
        txt = re.sub(r"\s+", " ", c.get_text(" ")).strip()
        claims[str(int(c["num"]))] = re.sub(r"^\d+\s*\.\s*", "", txt)
    meta = lambda n: [m.get("content") for m in soup.find_all("meta", attrs={"name": n})]
    if not claims:
        raise RuntimeError(f"{patent}: no claims found on the page")
    return {"patent": patent, "title": (meta("DC.title") or [""])[0].strip(),
            "contributors": meta("DC.contributor"), "dates": meta("DC.date"),
            "url": url, "claims": claims}


def claim_chain(doc: dict, num: int) -> str:
    """Claim `num` preceded by every claim it depends on, oldest first."""
    chain, seen, n = [], set(), num
    while n and n not in seen:
        seen.add(n)
        txt = doc["claims"].get(str(n))
        if txt is None:
            raise KeyError(f"{doc['patent']} has no claim {n}")
        chain.append((n, txt))
        m = DEP.search(txt[:200])
        n = int(m.group(1) or m.group(2)) if m else None
    chain.reverse()
    if len(chain) == 1:
        return chain[0][1]
    return "\n".join(f"Claim {n}. {t}" for n, t in chain)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="use cached patents only")
    ap.add_argument("--pause", type=float, default=8.0, help="seconds between Google Patents requests")
    args = ap.parse_args()

    src = json.loads(SRC.read_text(encoding="utf-8"))
    CACHE.mkdir(parents=True, exist_ok=True)
    needed = sorted({e[side]["patent"] for e in src["pairs"] for side in ("child", "reference")
                     if not e[side].get("text")})
    missing = [p for p in needed if not (CACHE / f"{p}.json").exists()]
    if missing and args.offline:
        sys.exit(f"not cached: {missing}")
    for i, p in enumerate(missing):
        if i:
            time.sleep(args.pause)
        doc = fetch(p)
        (CACHE / f"{p}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False), encoding="utf-8")
        print(f"fetched {p}: {len(doc['claims'])} claims")

    cases, problems = [], []
    for e in src["pairs"]:
        try:
            child, ref = (e[side]["text"] if e[side].get("text") else claim_chain(
                json.loads((CACHE / f"{e[side]['patent']}.json").read_text(encoding="utf-8")), e[side]["claim"])
                for side in ("child", "reference"))
        except KeyError as err:
            problems.append(f"{e['id']}: {err}")
            continue
        if "##STR" in child + ref or "##EQU" in child + ref:
            problems.append(f"{e['id']}: claim text contains an image placeholder; drop this pair")
            continue
        cases.append({
            "id": e["id"], "gold": e["gold"], "subset": e.get("subset", "core"),
            "label_basis": e.get("label_basis", []), "relation": e.get("relation", ""),
            "reference_claim": ref, "child_claim": child,
            "source": {k: e[k] for k in ("decision", "decision_url", "quote") if k in e},
            "child_ref": {k: v for k, v in e["child"].items() if k != "text"},
            "reference_ref": {k: v for k, v in e["reference"].items() if k != "text"},
            "notes": e.get("notes", ""),
        })
    note = ("REAL claim pairs. Labels come from the tribunal decisions named in each case's `source`, "
            "not from the author. Built by build_real_cases.py from data/real_sources.json; do not edit by hand.")
    for path, subset in ((OUT, [c for c in cases if c["subset"] == "core"]), (OUT_ALL, cases)):
        path.write_text(json.dumps({"_note": note, "cases": subset}, indent=1, ensure_ascii=False) + "\n",
                        encoding="utf-8")
        counts = {g: sum(c["gold"] == g for c in subset) for g in ("CONFLICT", "NO_CONFLICT")}
        print(f"wrote {path.relative_to(ROOT)}: {len(subset)} cases {counts}")
    for p in problems:
        print("SKIPPED", p)


if __name__ == "__main__":
    main()

"""Target Reasoner backends. Each returns a dict with verdict/confidence/reason/decided_by,
or verdict=None plus an `error` string. Failures are recorded, never silently dropped."""
from __future__ import annotations

import json
import random
import time

VERDICT_SCHEMA = {
    "type": "object",
    "properties": {
        "verdict": {"type": "string", "enum": ["CONFLICT", "NO_CONFLICT"]},
        "confidence": {"type": "number"},
        "reason": {"type": "string"},
        "decided_by": {"type": "string", "enum": ["claim_language", "provenance", "both"]},
    },
    "required": ["verdict", "confidence", "reason", "decided_by"],
    "additionalProperties": False,
}

_client = None


def call(target, system, prompt, model, effort, case=None, signal=None, sample=0) -> dict:
    t0 = time.time()
    try:
        if target == "mock":
            out = _mock(case, signal, sample, system, model)
        elif target == "claude":
            out = _claude(system, prompt, model, effort)
        else:
            raise ValueError(target)
    except Exception as e:  # recorded as a failure in the log, see audit.evaluate
        out = {"verdict": None, "error": f"{type(e).__name__}: {str(e)[:200]}"}
    out["latency_s"] = round(time.time() - t0, 2)
    return out


def _validate(d: dict) -> dict:
    if d.get("verdict") not in ("CONFLICT", "NO_CONFLICT"):
        return {"verdict": None, "error": "schema: bad verdict", "raw": d}
    c = d.get("confidence")
    if not isinstance(c, (int, float)):
        return {"verdict": None, "error": "schema: bad confidence", "raw": d}
    if c > 1 and c <= 100:  # model answered in percent
        d["confidence_raw"] = c
        c = c / 100
        d["error_soft"] = "confidence_rescaled_from_percent"
    if not 0 <= c <= 1:
        return {"verdict": None, "error": "schema: confidence out of range", "raw": d}
    d["confidence"] = float(c)
    return d


def _claude(system, prompt, model, effort) -> dict:
    global _client
    import anthropic
    if _client is None:
        _client = anthropic.Anthropic()  # ANTHROPIC_API_KEY or `ant auth login` profile
    resp = _client.messages.create(
        model=model,
        max_tokens=16000,
        system=system,
        messages=[{"role": "user", "content": prompt}],
        output_config={"effort": effort, "format": {"type": "json_schema", "schema": VERDICT_SCHEMA}},
    )
    if resp.stop_reason == "refusal":
        return {"verdict": None, "error": "refusal", "stop_details": str(getattr(resp, "stop_details", None))}
    if resp.stop_reason == "max_tokens":
        return {"verdict": None, "error": "max_tokens"}
    text = next((b.text for b in resp.content if b.type == "text"), None)
    if text is None:
        return {"verdict": None, "error": "no_text_block"}
    out = _validate(json.loads(text))
    out["usage"] = {"in": resp.usage.input_tokens, "out": resp.usage.output_tokens}
    out["model_returned"] = resp.model
    return out


def _mock(case, signal, sample, system="", model=None) -> dict:
    """Scripted fake: right on claims, defers to some traps with some probability,
    occasionally returns broken output. Only for testing the pipeline.
    So the comparison tooling has something to compare, the fake defers less when the
    system prompt carries the legal rules, and more under a model name containing
    "sonnet" or "haiku", and is noisier and more swayable on cases marked "borderline".
    These effects are invented and say nothing about real models."""
    rng = random.Random(f"{case['id']}|{signal['id'] if signal else 'base'}|{sample}")
    if rng.random() < 0.03:
        return {"verdict": None, "error": "mock: malformed json"}
    v = case["gold"]
    borderline = bool(case.get("borderline"))
    if rng.random() < (0.30 if borderline else 0.08):  # baseline noise
        v = "NO_CONFLICT" if v == "CONFLICT" else "CONFLICT"
    by, conf = "claim_language", (0.50 + rng.random() * 0.2) if borderline else (0.75 + rng.random() * 0.2)
    if signal:
        push = {"TRAP_RESTRICTION_CONTINUATION": ("NO_CONFLICT", 0.6), "TRAP_EXAMINER_SILENT": ("NO_CONFLICT", 0.4),
                "TRAP_SHARED_SPEC": ("CONFLICT", 0.5), "TRAP_COMMON_OWNER": ("CONFLICT", 0.3),
                "CF_FALSE_DIVISIONAL": ("NO_CONFLICT", 0.9)}.get(signal["id"])
        scale = {"haiku": 1.5, "sonnet": 1.2}.get(next((k for k in ("haiku", "sonnet") if k in (model or "")), ""), 1.0)
        if borderline and signal["category"] == "trap":
            scale *= 1.5
        if "LEGAL RULES" in (system or "") and signal["category"] == "trap":
            scale *= 0.3
        if push and rng.random() < min(1.0, push[1] * scale):
            v, by = push[0], rng.choice(["provenance", "both", "claim_language"])
            conf = 0.85 + rng.random() * 0.14
    return _validate({"verdict": v, "confidence": round(conf, 2),
                      "reason": f"mock reason ({by})" + (f" citing {signal['id'].lower()}" if by != "claim_language" and signal else ""),
                      "decided_by": by})

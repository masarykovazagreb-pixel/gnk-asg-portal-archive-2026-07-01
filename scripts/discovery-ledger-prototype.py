"""Offline-only inspection planning prototype. No I/O, network, or publisher.

The operator supplies verified live-page metadata and its existing public_article
validator. Use sitemap lastmod only to find candidates; it is deliberately not
part of the material signature. Storage and actual GSC calls remain external.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
import unicodedata

UTC = dt.timezone.utc
CHECKPOINTS = (0, 24, 72, 168)
RETENTION = dt.timedelta(days=14)
ERROR_COOLDOWN = dt.timedelta(hours=6)
HASH = re.compile(r"[0-9a-f]{64}")
VERDICTS = frozenset({"PASS", "FAIL", "NEUTRAL", "PARTIAL", "UNKNOWN", "ERROR"})


def timestamp(value):
    if isinstance(value, str):
        value = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    if not isinstance(value, dt.datetime) or value.tzinfo is None:
        raise ValueError("timezone-aware timestamp required")
    return value.astimezone(UTC)


def normalize_text(value):
    if not isinstance(value, str):
        raise ValueError("verified metadata text required")
    return " ".join(unicodedata.normalize("NFC", value).split())


def material_signature(observation):
    """Fingerprint verified, stable public fields; never hash counters/lastmod."""
    if observation.get("technicalReady") is not True:
        return None
    if observation.get("canonical") != observation.get("url"):
        return None
    body = observation.get("bodyFingerprint")
    if not isinstance(body, str) or not HASH.fullmatch(body):
        return None
    # Actual empty description is valid, absent/unknown is not.
    title = normalize_text(observation.get("title"))
    description = normalize_text(observation.get("description"))
    schema = observation.get("schemaTypes")
    if not title or not isinstance(schema, list) or not schema:
        return None
    if not all(isinstance(s, str) and s.strip() for s in schema):
        return None
    stable = [observation["canonical"], body, title, description,
              sorted(set(normalize_text(s) for s in schema))]
    return hashlib.sha256(json.dumps(stable, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()


def age_checkpoint(published_at, now):
    age = timestamp(now) - timestamp(published_at)
    if age < dt.timedelta(0) or age > RETENTION:
        return None
    return max(h for h in CHECKPOINTS if age >= dt.timedelta(hours=h))


def plan(observations, ledger, now, validator, limit=20):
    """Return bounded due rows. Unchanged rows at same checkpoint are skipped."""
    now = timestamp(now)
    if not isinstance(limit, int) or not 1 <= limit <= 50:
        raise ValueError("limit must be 1..50")
    candidates = {}
    for observation in observations:
        url = observation.get("url")
        if not validator(url):
            raise ValueError("out-of-scope article")
        published = timestamp(observation.get("publishedAt"))
        checkpoint = age_checkpoint(published, now)
        if checkpoint is None:
            continue
        signature = material_signature(observation)
        if signature is None:
            continue
        row = {"url": url, "publishedAt": published.isoformat(),
               "signature": signature, "checkpoint": checkpoint}
        if url in candidates and candidates[url] != row:
            raise ValueError("conflicting duplicate observation")
        candidates[url] = row
    due = []
    for url, row in candidates.items():
        state = ledger.get(url, {})
        if state and timestamp(state["publishedAt"]) != timestamp(row["publishedAt"]):
            raise ValueError("conflicting publication timestamp")
        last_attempt = timestamp(state["lastAttemptAt"]) if "lastAttemptAt" in state else None
        if last_attempt and (last_attempt > now or (state.get("lastOutcome") == "ERROR"
                           and now - last_attempt < ERROR_COOLDOWN)):
            continue
        prior_signature = state.get("lastSuccessfulSignature")
        if prior_signature == row["signature"] and state.get("lastSuccessfulCheckpoint", -1) >= row["checkpoint"]:
            continue
        reason = "new" if not prior_signature else "material-change" if prior_signature != row["signature"] else "checkpoint"
        # Oldest due observation first; deterministic URL tie-breaker.
        # A first-ever pending observation is never displaced by repeated checks
        # of previously observed URLs. Caller should retain existing age bands.
        last_success = timestamp(state["lastSuccessfulAt"]) if "lastSuccessfulAt" in state else dt.datetime.min.replace(tzinfo=UTC)
        due.append((last_success, row["publishedAt"], url, {**row, "reason": reason}))
    return [entry for _, _, _, entry in sorted(due)[:limit]]


def record_result(ledger, entry, now, verdict, validator):
    """Return new ledger; no token, raw payload, article prose, or URL fetch.

    PASS/FAIL/etc mark a successful diagnostic read, NOT a Google index promise.
    ERROR marks an attempted check and retry cooldown, not a completed checkpoint.
    No-auth = no attempt: caller does not call this function.
    """
    now = timestamp(now)
    url = entry.get("url")
    signature = entry.get("signature")
    if (verdict not in VERDICTS or not validator(url) or not isinstance(signature, str)
            or not HASH.fullmatch(signature)
            or entry.get("checkpoint") != age_checkpoint(entry.get("publishedAt"), now)):
        raise ValueError("invalid or stale inspection result")
    state = dict(ledger.get(url, {}))
    if state and timestamp(state["publishedAt"]) != timestamp(entry["publishedAt"]):
        raise ValueError("conflicting publication timestamp")
    if "lastAttemptAt" in state and timestamp(state["lastAttemptAt"]) > now:
        raise ValueError("out-of-order result")
    state.update({"publishedAt": entry["publishedAt"], "lastAttemptAt": now.isoformat(),
                  "lastOutcome": verdict})
    if verdict != "ERROR":
        state.update({"lastSuccessfulAt": now.isoformat(),
                      "lastSuccessfulSignature": signature,
                      "lastSuccessfulCheckpoint": entry["checkpoint"]})
    return {**ledger, url: state}


def prune(ledger, now, validator):
    """Retain the same 14-day publication horizon as the current operator."""
    return {url: dict(state) for url, state in ledger.items()
            if validator(url) and age_checkpoint(state["publishedAt"], now) is not None}

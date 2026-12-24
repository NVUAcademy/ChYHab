#!/usr/bin/env python3
"""Deterministic offline aggregates for approved data; never fetch, upload or identify people."""
import argparse
import collections
import datetime as dt
import hashlib
import json
import pathlib
import re
import sys

SOURCES = ("synthetic", "demo", "research")
ACTORS = ("learner", "internal", "bot")
KINDS = ("enrolled", "active", "completed", "assessment")
STAGES = ("baseline", "retention", "transfer")
BASE = {"schema", "event_id", "actor_id", "ts", "source", "consent", "actor_type", "kind"}
MAX_ROWS = 100000
MAX_BYTES = 32 * 1024 * 1024
MIN_DATE = dt.date(2000, 1, 1)


def timestamp(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z", value, re.ASCII):
        raise ValueError("timestamp")
    parsed = dt.datetime.fromisoformat(value[:-1] + "+00:00")
    if parsed.date() < MIN_DATE:
        raise ValueError("timestamp")
    return parsed


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False).encode("utf-8")


def digest(obj):
    return hashlib.sha256(canonical(obj)).hexdigest()


def validate_event(row):
    if type(row) is not dict:
        return False
    required = BASE | ({"assessment_type", "score"} if row.get("kind") == "assessment" else set())
    if set(row) != required:
        return False
    if type(row["schema"]) is not int or row["schema"] != 1:
        return False
    if not isinstance(row["event_id"], str) or not re.fullmatch(r"e_[a-f0-9]{32}", row["event_id"], re.ASCII):
        return False
    if not isinstance(row["actor_id"], str) or not re.fullmatch(r"p_[a-f0-9]{32}", row["actor_id"], re.ASCII):
        return False
    if row["source"] not in SOURCES or type(row["consent"]) is not bool or row["actor_type"] not in ACTORS or row["kind"] not in KINDS:
        return False
    try:
        timestamp(row["ts"])
    except (ValueError, OverflowError):
        return False
    return row["kind"] != "assessment" or (
        row["assessment_type"] in STAGES and type(row["score"]) is int and 0 <= row["score"] <= 100
    )


def as_of_date(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value, re.ASCII):
        raise ValueError("explicit UTC cutoff date required")
    day = dt.date.fromisoformat(value)
    if day <= MIN_DATE:
        raise ValueError("cutoff must follow 2000-01-01")
    return day


def rate(n, d):
    return round(n / d, 6) if d else None


def cleanroom(events, *, mode, as_of):
    """Process a single declared source, prior to the exclusive UTC as_of date.

    The immutable result contains only aggregates and audit digests.
    No actor identifiers, free text, or event contents are exported.
    """
    if mode not in SOURCES:
        raise ValueError("mode must be synthetic, demo, or research")
    cutoff = as_of_date(as_of)
    if type(events) is not list or len(events) > MAX_ROWS:
        raise ValueError("invalid event batch")
    ledger = dict.fromkeys(("invalid", "wrong_source", "at_or_after_cutoff", "conflicting_event_id",
                            "nonlearner_actor", "consent_denied_actor", "duplicate", "accepted"), 0)
    valid = []
    groups = collections.defaultdict(set)
    nonlearner, denied = set(), set()
    # First identify all exclusions, regardless of row order. A consent=false or
    # internal/bot observation quarantines the whole actor in this source/window.
    for row in events:
        if not validate_event(row):
            ledger["invalid"] += 1
            continue
        if row["source"] != mode:
            ledger["wrong_source"] += 1
            continue
        when = timestamp(row["ts"])
        if when.date() >= cutoff:
            ledger["at_or_after_cutoff"] += 1
            continue
        valid.append(row)
        groups[row["event_id"]].add(canonical(row))
        if row["actor_type"] != "learner":
            nonlearner.add(row["actor_id"])
        if mode == "research" and row["consent"] is not True:
            denied.add(row["actor_id"])
    conflicts = {eid for eid, variants in groups.items() if len(variants) > 1}
    visited = set()
    accepted = []
    for row in valid:
        actor, eid = row["actor_id"], row["event_id"]
        if eid in conflicts:
            ledger["conflicting_event_id"] += 1
        elif actor in nonlearner:
            ledger["nonlearner_actor"] += 1
        elif actor in denied:
            ledger["consent_denied_actor"] += 1
        elif eid in visited:
            ledger["duplicate"] += 1
        else:
            visited.add(eid)
            accepted.append(row)
            ledger["accepted"] += 1
    assert sum(ledger.values()) == len(events)
    accepted.sort(key=lambda e: (e["ts"], e["event_id"]))
    users = {e["actor_id"] for e in accepted}
    activity = collections.defaultdict(set)
    completions = set()
    evaluations = collections.defaultdict(list)
    for row in accepted:
        actor, kind = row["actor_id"], row["kind"]
        when = timestamp(row["ts"])
        if kind != "enrolled":
            activity[actor].add(when.date())
        if kind == "completed":
            completions.add(actor)
        if kind == "assessment":
            evaluations[actor].append((when, row["assessment_type"], row["score"]))
    def engagement_retention(days):
        eligible = returned = 0
        for used in activity.values():
            first = min(used)
            if (cutoff - first).days > days:  # target day completely observed
                target = first + dt.timedelta(days=days)
                eligible += 1
                returned += target in used
        return {"eligible": eligible, "returned": returned, "rate": rate(returned, eligible)}
    # Retention: earliest delayed assessment >=24h post-baseline; transfer:
    # earliest separately labelled new-context assessment after baseline.
    # These are descriptive within-person score differences, not causal effects.
    def paired(stage):
        differences = []
        for observations in evaluations.values():
            baseline = next((r for r in observations if r[1] == "baseline"), None)
            if baseline is None:
                continue
            min_gap = dt.timedelta(hours=24) if stage == "retention" else dt.timedelta(0)
            followup = next((r for r in observations if r[1] == stage and r[0] > baseline[0] and r[0] - baseline[0] >= min_gap), None)
            if followup:
                differences.append(followup[2] - baseline[2])
        n = len(differences)
        return {"paired_users": n, "sum_change_points": sum(differences),
                "mean_change_points": round(sum(differences)/n, 6) if n else None}
    result = {
        "schema": 1,
        "source": mode,
        "as_of_exclusive_utc_date": as_of,
        "scope": "private_offline_aggregate",
        "synthetic_or_demo_not_research": mode != "research",
        "consent_rule": "all research rows explicitly consent; whole actor excluded when a denied observation exists in source/window",
        "input_rows": len(events),
        "ledger": ledger,
        "metrics": {
            "unique_users": len(users),
            "active_users": len(activity),
            "completed_users": len(completions),
            "d1_engagement_retention": engagement_retention(1),
            "d7_engagement_retention": engagement_retention(7),
            "learning_retention_24h": paired("retention"),
            "learning_transfer": paired("transfer"),
        },
        "accepted_event_sha256": digest(accepted),
        "limitations": ["observed activity only; UTC calendar-day cohorts; no causal inference",
                        "timestamps, consent and assessment labels unverified by this tool",
                        "private research analysis, not a public dashboard; small cells not publishable"],
    }
    # A malformed row might lack a source or explicit consent. A research
    # batch with any invalid row is quarantined: ledger is validation-only;
    # no research aggregates or accepted-event evidence are released.
    if mode == 'research' and ledger['invalid']:
        result['scope'] = 'quarantined_offline_batch'
        result['status'] = 'QUARANTINED_INVALID_ROWS'
        result['metrics'] = None
        result['accepted_event_sha256'] = None
        result['limitations'].append('ledger accepted rows are validation candidates only; no research metrics released')
    else:
        result['status'] = 'LOCAL_AGGREGATE'
    result["summary_sha256"] = digest(result)
    return result


def read_events(file):
    # Explicit local JSON only. Reject duplicate keys rather than silently accepting.
    def unique_pairs(pairs):
        out = {}
        for key, val in pairs:
            if key in out:
                raise ValueError("duplicate JSON key")
            out[key] = val
        return out
    path = pathlib.Path(file)
    if not path.is_file() or path.stat().st_size > MAX_BYTES:
        raise ValueError("invalid event file")
    with path.open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("event file limit")
    parsed = json.loads(raw, object_pairs_hook=unique_pairs,
                        parse_constant=lambda v: (_ for _ in ()).throw(ValueError("non-finite JSON")))
    if type(parsed) is dict and set(parsed) == {"schema", "source", "scope", "exported_at", "events"}:
        if type(parsed["schema"]) is not int or parsed["schema"] != 1 or parsed["scope"] != "local-export" or parsed["source"] not in SOURCES:
            raise ValueError("invalid passport")
        timestamp(parsed["exported_at"])
        if type(parsed["events"]) is not list or any(type(e) is not dict or e.get("source") != parsed["source"] for e in parsed["events"]):
            raise ValueError("mixed passport source")
        return parsed["events"]
    return parsed


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("events", help="explicit local JSON array or local passport export")
    parser.add_argument("--mode", required=True, choices=SOURCES)
    parser.add_argument("--as-of", required=True, help="exclusive UTC calendar cutoff YYYY-MM-DD")
    args = parser.parse_args(argv)
    try:
        print(canonical(cleanroom(read_events(args.events), mode=args.mode, as_of=args.as_of)).decode())
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        print("cleanroom: invalid local input or cutoff", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

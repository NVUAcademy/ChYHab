# NVU Evidence candidate: upgrades 12-15

Offline and local only. No event collection occurs during script load. No network,
token, external telemetry, account lookup, server endpoint, or real student record
was used in development/tests. Integrate only an explicit, voluntary UI action.

## Browser API

Load js/nvu-evidence.js after other app modules; browser global NVUEvidence
(CommonJS require is supported for tests).

- createPassport({source:'demo', consent:false, storage?: localStorage})
  -> { record(kind,data?), exportPassport(), deletePassport() }.
  record is the **only** write action; call only when the local user explicitly
  requests it. record('active'), record('completed'), record('enrolled'),
  record('assessment',{assessment_type:'baseline'|'retention'|'transfer',
  score:integer 0..100}). No names, accounts, emails, student numbers, lesson
  text, free text, or actual identifiers are accepted. Random independent local
  pseudonyms, created by Web Crypto, are NOT anonymous or proof of consent.
  A research passport requires explicit consent:true. Caller must obtain
  separately documented informed consent and approval (especially minors);
  **do not default a real learner to research** or automatically record it.
  Export yields a local JSON-compatible object with timestamped events and
  pseudonym (private; user-controlled save only, no upload). Delete removes only
  this localStorage key, not downloaded copies/backups or any other storage.
  Wrong-source/mode or corrupted existing storage is refused, not overwritten.
  Use a single writer (one browser tab); simultaneous localStorage writes are
  not a transactional database.
- validateEvent(row): strict boolean validation of exact allowlisted schema
  (see test fixture); ISO UTC milliseconds at or after 2000-01-01.
- teacherPulse(events,{source:'demo', minCount:10}): a whole-cohort snapshot.
  Dedup identical event IDs; conflicting IDs excluded. Internal/bot actors
  excluded; denied research consent excludes the whole actor in declared source.
  Research mode also suppresses the entire batch on any malformed row (including missing/unlabelled source or missing consent). No subgroup filter or individual identifiers. Suppress the entire report if
  cohort smaller than configured k (minimum 5) or a positive active/completed
  cell or its complement is smaller than k. Not differential privacy; repeated
  overlapping queries can reveal information. No public endpoint enabled.
  Teacher/caller must use approved full cohort only, not select individual
  records. No identity verification.
- feedbackMetadata({category,severity,page,release}): returns standalone
  timestamped ticket metadata with random ID but no actor ID, free text,
  URL/query, email or raw log. Categories: bug/accessibility/content/performance/
  navigation/other; severities low/medium/high; pages home/practice/game/
  dashboard/wallet/other; release x.y.z numeric. Returns local object only.

## Offline cleanroom

    python -B scripts/nvu-evidence-cleanroom.py events.json --mode synthetic --as-of 2026-12-10

Explicit local file: JSON array or passport local-export JSON object. Source
mode must be synthetic/demo/research. Do not process real data without a
separate approved ethical protocol and documented consent; no live data was
accessed. All research rows must carry explicit boolean true; if any validated
row in the chosen source/time window carries denied consent, the whole actor
is excluded. All validated bot/internal actors are excluded. Invalid/extra
fields, other source, future/non-mature rows, conflicting IDs and duplicates
get an auditable count-only exclusion ledger with one mutually exclusive row
reason; sums reconcile. No raw rows or pseudonyms are output. Declared labels
are unverified by this tool; provenance/consent and assessment comparability
must be checked independently. Invalid rows cannot establish consent. For research mode, any invalid row quarantines the entire batch; ledger remains count-only validation evidence (accepted means candidate, not research admission), status QUARANTINED_INVALID_ROWS, metrics and accepted-event digest null. Valid other-source rows are separately counted as wrong_source. No research metrics or ready claim until corrected and revalidated.

Metrics:
- unique_users = distinct actor with any included event (enrolled counts).
- active_users = distinct actor with active/completed/assessment event.
- completed_users = distinct actor with at least one completed event.
- D1 and D7 = users active exactly 1 or 7 UTC calendar days following their
  first observed active date; denominator excludes users whose target day is
  not fully before the explicit **exclusive** cutoff. Null rates if no cohort.
  These are engagement metrics, not learning gains.
- learning_retention_24h = paired earliest baseline and earliest labelled
  retention score at least 24h later; mean change in points, paired n/sum.
- learning_transfer = paired earliest baseline and earliest separately labelled
  transfer assessment after baseline. A label does not prove distinct unseen
  task or comparable rubric. No causal claim, no Q1/efficacy claim, no real
  population result. For formal research preregister timing, comparability,
  independent scoring and analysis protocol.
- Deterministic canonical SHA-256 of sorted accepted event rows and aggregate
  summary (summary hash excludes own field); input order independence tested.
  SHA demonstrates reproducible bytes, not participant authenticity.
- Private analysis only: small metrics/denominators and raw input are not
  public reports. Teacher Pulse has separate suppression rules.

## Tests

    node --test tests/nvu-evidence.test.cjs
    python -B -m unittest discover -s tests -p test_nvu_evidence_cleanroom.py -v

Synthetic fixtures only, including PII-shaped placeholders and pseudonyms.

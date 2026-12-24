import copy
import importlib.util
import json
import pathlib
import random
import subprocess
import sys
import tempfile
import unittest

SCRIPT = pathlib.Path(__file__).resolve().parents[1] / "scripts" / "nvu-evidence-cleanroom.py"
SPEC = importlib.util.spec_from_file_location("cleanroom", SCRIPT)
C = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(C)


def row(n, a, day=1, kind="active", **extra):
    return dict(schema=1, event_id=f"e_{n:032x}", actor_id=f"p_{a:032x}",
                ts=f"2026-12-{day:02d}T01:00:00.000Z", source="synthetic",
                consent=False, actor_type="learner", kind=kind) | extra


class CleanroomTests(unittest.TestCase):
    def test_exact_validation(self):
        self.assertTrue(C.validate_event(row(1, 1)))
        for bad in ({"name": "synthetic"}, {"actor_id": "person@example.invalid"},
                    {"ts": "2026-02-31T00:00:00.000Z"}, {"schema": True}, {"consent":"yes"},
                    {"source":"production"}, {"kind":"unrecognized"}):
            self.assertFalse(C.validate_event(row(1, 1, **bad)))
        for score in (-1, 101, "90", True, 1.5):
            self.assertFalse(C.validate_event(row(1, 1, kind="assessment", assessment_type="baseline", score=score)))

    def test_unique_active_completed_distinct(self):
        events = [row(1, 1, kind="enrolled"),row(2, 2),row(3,2,kind="completed"),row(4, 2),row(5,3,kind="enrolled")]
        r = C.cleanroom(events, mode="synthetic", as_of="2026-12-10")
        self.assertEqual((r["metrics"]["unique_users"],r["metrics"]["active_users"],r["metrics"]["completed_users"]),(3,1,1))

    def test_d1_d7_exact_maturity_and_utc_boundary(self):
        events=[row(1,1,1),row(2,1,2),row(3,1,8),
                row(4,2,2),row(5,2,4),row(6,2,9),
                row(7,3,8),row(8,3,9),row(9,4,9),
                row(10,5,1,kind="enrolled"),row(11,5,6),row(12,6,1),row(13,6,10)]
        r=C.cleanroom(events, mode="synthetic",as_of="2026-12-10")
        d1=r["metrics"]["d1_engagement_retention"]
        d7=r["metrics"]["d7_engagement_retention"]
        self.assertEqual(d1,{"eligible":5,"returned":2,"rate":.4})
        self.assertEqual(d7,{"eligible":3,"returned":2,"rate":.666667})
        self.assertEqual(r["ledger"]["at_or_after_cutoff"],1)

    def test_zero_denominators(self):
        r=C.cleanroom([],mode="demo",as_of="2026-12-10")
        self.assertEqual(r["metrics"]["d1_engagement_retention"],{"eligible":0,"returned":0,"rate":None})
        self.assertIsNone(r["metrics"]["learning_transfer"]["mean_change_points"])

    def test_research_exclusions_whole_actor_and_no_id_leak(self):
        research={"source":"research","consent":True}
        events=[row(1,1,**research),row(2,2,**research),row(3,2,source="research",consent=False),
                row(4,3,**research, actor_type="bot"),row(5,3,**research),row(6,4,**research,actor_type="internal"),
                row(7,5),row(8,6,source="demo")]
        result=C.cleanroom(events,mode="research",as_of="2026-12-10")
        self.assertEqual(result["metrics"]["unique_users"],1)
        self.assertEqual(result["ledger"]["nonlearner_actor"],3)
        self.assertEqual(result["ledger"]["consent_denied_actor"],2)
        self.assertEqual(result["ledger"]["wrong_source"],2)
        self.assertEqual(result["ledger"]["invalid"],0)
        self.assertEqual(sum(result["ledger"].values()),len(events))
        self.assertNotIn("p_000",json.dumps(result))
        self.assertNotIn("PII-synthetic",json.dumps(result))

    def test_malformed_research_batch_quarantined_no_metrics(self):
        clean = [row(n, n, source="research", consent=True) for n in range(1, 11)]
        malformed = row(100, 100, kind="assessment", source="research", consent=True,
                        assessment_type="retention", score=999)
        missing_consent = row(101, 101, source="research", consent=True)
        del missing_consent["consent"]
        unlabelled = row(102, 102, source="research", consent=True)
        del unlabelled["source"]
        for bad in (malformed, missing_consent, unlabelled, None):
            result = C.cleanroom(clean + [bad, row(103, 103, source="demo")],
                                 mode="research", as_of="2026-12-10")
            self.assertEqual(result["status"], "QUARANTINED_INVALID_ROWS")
            self.assertEqual(result["scope"], "quarantined_offline_batch")
            self.assertIsNone(result["metrics"])
            self.assertIsNone(result["accepted_event_sha256"])
            self.assertEqual(result["ledger"]["accepted"], 10)
            self.assertEqual(result["ledger"]["invalid"], 1)
            self.assertEqual(result["ledger"]["wrong_source"], 1)
            self.assertEqual(sum(result["ledger"].values()), 12)
        self.assertEqual(C.cleanroom(clean, mode="research", as_of="2026-12-10")["status"], "LOCAL_AGGREGATE")

    def test_dedup_conflict_quarantine_and_order_independence(self):
        a=row(1,1); b=row(2,2); events=[a,copy.deepcopy(a),b,b|{"kind":"completed"},row(3,3)]
        one=C.cleanroom(events,mode="synthetic",as_of="2026-12-10")
        random.Random(3).shuffle(events)
        two=C.cleanroom(events,mode="synthetic",as_of="2026-12-10")
        self.assertEqual(one,two)
        self.assertEqual(one["ledger"]["duplicate"],1)
        self.assertEqual(one["ledger"]["conflicting_event_id"],2)
        self.assertEqual(one["ledger"]["accepted"],2)
        self.assertEqual(one["metrics"]["unique_users"],2)

    def test_learning_stage_distinct_and_no_same_day_retention(self):
        def a(n,actor,day, stage,score):
            return row(n,actor,day,"assessment",assessment_type=stage,score=score)
        events=[a(1,1,1,"baseline",50),a(2,1,1,"retention",99),a(3,1,2,"retention",65),a(4,1,3,"transfer",55),
                a(5,2,1,"baseline",80),a(6,2,2,"retention",70),a(7,2,3,"retention",90),a(8,3,2,"transfer",99),
                a(9,4,1,"transfer",95),a(10,4,2,"baseline",50),a(11,4,3,"transfer",70)]
        r=C.cleanroom(events,mode="synthetic",as_of="2026-12-10")["metrics"]
        self.assertEqual(r["learning_retention_24h"],{"paired_users":2,"sum_change_points":5,"mean_change_points":2.5})
        self.assertEqual(r["learning_transfer"],{"paired_users":2,"sum_change_points":25,"mean_change_points":12.5})
        # Engagement retention is not the same construct as assessment retention.
        self.assertNotEqual(r["d1_engagement_retention"],r["learning_retention_24h"])

    def test_reproducible_summary_hash_and_provenance(self):
        rows=[row(1,1),row(2,1,kind="completed")]
        r=C.cleanroom(rows,mode="synthetic",as_of="2026-12-10")
        h=r.pop("summary_sha256")
        self.assertEqual(h,C.digest(r))
        self.assertTrue(r["synthetic_or_demo_not_research"])
        r2=C.cleanroom(rows,mode="demo",as_of="2026-12-10")
        self.assertEqual(r2["ledger"]["wrong_source"],2)
        self.assertNotEqual(h,r2["summary_sha256"])

    def test_invalid_cutoff_or_mode(self):
        for bad in ("2026-02-31","tomorrow","2026-12-10T00:00Z",None):
            with self.assertRaises(ValueError):
                C.cleanroom([],mode="synthetic",as_of=bad)
        with self.assertRaises(ValueError):
            C.cleanroom([],mode="unknown",as_of="2026-12-10")

    def test_cli_good_bad_and_passport(self):
        with tempfile.TemporaryDirectory() as d:
            path=pathlib.Path(d)/"events.json"
            export={"schema":1,"source":"synthetic","scope":"local-export","exported_at":"2026-12-05T00:00:00.000Z","events":[row(1,1)]}
            path.write_text(json.dumps(export),encoding="utf-8")
            p=subprocess.run([sys.executable,"-B",str(SCRIPT),str(path),"--mode","synthetic","--as-of","2026-12-10"],capture_output=True,text=True)
            self.assertEqual(p.returncode,0,p.stderr)
            self.assertEqual(json.loads(p.stdout)["metrics"]["unique_users"],1)
            export["events"][0]["source"]="research"
            path.write_text(json.dumps(export),encoding="utf-8")
            with self.assertRaises(ValueError):
                C.read_events(path)
            path.write_text('[{"foo":1,"foo":2}]',encoding="utf-8")
            p=subprocess.run([sys.executable,"-B",str(SCRIPT),str(path),"--mode","synthetic","--as-of","2026-12-10"],capture_output=True,text=True)
            self.assertEqual(p.returncode,2)
            self.assertEqual(p.stdout,"")
            self.assertNotIn("foo",p.stderr)


if __name__ == "__main__":
    unittest.main()

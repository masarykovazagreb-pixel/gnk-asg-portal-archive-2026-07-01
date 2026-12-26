import datetime as dt
import hashlib
import importlib.util
import pathlib
import unittest

HERE = pathlib.Path(__file__).parent
def load(name, file):
    s = importlib.util.spec_from_file_location(name, HERE / file)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m

operator = load("operator_baseline", "aktual-google-discovery-v1.py")
helper = load("ledger_proto", "discovery-ledger-prototype.py")
UTC = dt.timezone.utc
PUBLISHED = dt.datetime(2026, 12, 26, 12, tzinfo=UTC)
URL = "https://gnk-asg.hr/aktual/analize/test/"
VALID = operator.public_article
def at(hours): return PUBLISHED + dt.timedelta(hours=hours)
def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def obs(url=URL, **kw):
    d = {"url": url, "canonical": url, "publishedAt": PUBLISHED.isoformat(),
         "title": "Naslov", "description": "Sažetak", "schemaTypes": ["AnalysisNewsArticle"],
         "bodyFingerprint": digest("body"), "technicalReady": True}
    return {**d, **kw}
def plan(observations, state, hours=1, limit=20):
    return helper.plan(observations, state, at(hours), VALID, limit)
def record(state, row, hours=1, verdict="PASS"):
    return helper.record_result(state, row, at(hours), verdict, VALID)


class LedgerTest(unittest.TestCase):
    def test_repeat_unchanged(self):
        rows = plan([obs()], {})
        self.assertEqual(len(rows), 1)
        state = record({}, rows[0], verdict="FAIL") # API read succeeded regardless of verdict
        self.assertEqual(plan([obs()], state, hours=2), [])

    def test_body_change(self):
        state = record({}, plan([obs()], {})[0])
        rows = plan([obs(bodyFingerprint=digest("updated"))], state, hours=2)
        self.assertEqual(rows[0]["reason"], "material-change")
        self.assertNotEqual(rows[0]["signature"], state[URL]["lastSuccessfulSignature"])

    def test_meta_change(self):
        state = record({}, plan([obs()], {})[0])
        for changes in ({"title": "Ispravljen naslov"}, {"description": "Novi opis"}, {"schemaTypes": ["Article"]}):
            self.assertEqual(plan([obs(**changes)], state, hours=2)[0]["reason"], "material-change")

    def test_whitespace_and_lastmod_ignore(self):
        state = record({}, plan([obs()], {})[0])
        self.assertEqual(plan([obs(title=" Naslov\n ",description=" Sažetak ",lastmod=at(2).isoformat())],state,2), [])

    def test_checkpoints(self):
        state = {}
        for hour, milestone in ((1,0),(24,24),(72,72),(168,168)):
            row = plan([obs()], state, hour)[0]
            self.assertEqual(row["checkpoint"], milestone)
            state = record(state,row,hour)
            self.assertEqual(plan([obs()], state, hour+1), [])

    def test_error_cooldown_and_no_fake_milestone(self):
        state = record({},plan([obs()],{})[0],verdict="ERROR")
        self.assertNotIn("lastSuccessfulCheckpoint",state[URL])
        self.assertEqual(plan([obs()],state,2),[])
        self.assertEqual(plan([obs()],state,7)[0]["reason"],"new")

    def test_duplicate_inputs(self):
        self.assertEqual(len(plan([obs(),obs()],{})),1)
        with self.assertRaises(ValueError):
            plan([obs(),obs(title="Different")],{})

    def test_noindex_and_canonical(self):
        self.assertEqual(plan([obs(technicalReady=False)],{}),[])
        self.assertEqual(plan([obs(canonical=URL+"other")],{}),[])

    def test_invalid_fingerprint_and_metadata(self):
        self.assertEqual(plan([obs(bodyFingerprint=None)],{}),[])
        with self.assertRaises(ValueError):
            plan([obs(description=None)],{})

    def test_private_and_external_url_reject(self):
        with self.assertRaises(ValueError):
            plan([obs("https://example.org/aktual/analize/test/")],{})
        with self.assertRaises(ValueError):
            plan([obs("https://gnk-asg.hr/aktual/api/private")],{})

    def test_bounded_order_and_later_urls(self):
        observations=[obs(URL+str(i)) for i in range(5)]
        state={}
        first=plan(observations,state,1,2)
        self.assertEqual(len(first),2)
        for row in first: state=record(state,row)
        second=plan(list(reversed(observations)),state,2,2)
        self.assertEqual(len(second),2)
        self.assertFalse(set(x["url"] for x in first)&set(x["url"] for x in second))

    def test_prune_and_future(self):
        state=record({},plan([obs()],{})[0])
        self.assertEqual(helper.prune(state,at(337),VALID),{})
        self.assertEqual(plan([obs()],state,337),[])
        self.assertEqual(plan([obs()],{},-1),[])

    def test_private_state_no_raw_prose_or_api_payload(self):
        state=record({},plan([obs()],{})[0])
        self.assertNotIn("Naslov",str(state))
        self.assertNotIn("Sažetak",str(state))
        self.assertEqual(set(state[URL]),{"publishedAt","lastAttemptAt","lastOutcome",
            "lastSuccessfulAt","lastSuccessfulSignature","lastSuccessfulCheckpoint"})

    def test_conflicting_publication_date(self):
        state=record({},plan([obs()],{})[0])
        with self.assertRaises(ValueError):
            plan([obs(publishedAt=at(0.5).isoformat())],state,2)


if __name__=="__main__":
    unittest.main()

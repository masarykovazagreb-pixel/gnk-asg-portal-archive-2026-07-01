import datetime as dt
import importlib.util
import json
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("discovery", pathlib.Path(__file__).with_name("aktual-google-discovery-v1.py"))
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)
NOW = dt.datetime(2026, 12, 26, 12, tzinfo=dt.timezone.utc)
URL = d.ORIGIN + "/aktual/vijesti/test/"
OTHER = d.ORIGIN + "/aktual/vijesti/test2/"
PAST = (NOW - dt.timedelta(hours=3)).isoformat()

def xml(rows, news=False):
    items = []
    for loc, at in rows:
        meta = f"<news:news><news:publication><news:name>Aktual Media</news:name><news:language>hr</news:language></news:publication><news:publication_date>{at}</news:publication_date><news:title>Test &amp; naslov</news:title></news:news>" if news else ""
        items.append(f"<url><loc>{loc}</loc>{meta}</url>")
    return ('<urlset xmlns="' + d.NS["s"] + '" xmlns:news="' + d.NS["n"] + '">' + "".join(items) + "</urlset>").encode()

def mock(registered=(), news_rows=None, error_at=None, noindex=False, rss_rows=()):
    calls = []
    def http(url, method="GET", token=None, data=None, max_bytes=0):
        calls.append((url, method, bool(token), data))
        if error_at == url:
            raise d.Rejection("HTTP 429")
        if url == d.INSPECT:
            return 200, {}, json.dumps({"inspectionResult":{"indexStatusResult":{"verdict":"PASS","coverageState":"Submitted and indexed","lastCrawlTime":PAST}}}).encode()
        if url.startswith(d.GSC):
            if method == "PUT":
                return 204, {}, b""
            return 200, {}, json.dumps({"sitemap":[{"path": x, "errors": "0"} for x in registered]}).encode()
        if url == d.RSS:
            from email.utils import format_datetime
            items = "".join(f"<item><link>{loc}</link><pubDate>{format_datetime(d.parse_date(at))}</pubDate></item>" for loc, at in rss_rows)
            return 200, {"content-type": "application/rss+xml"}, ("<rss version=\"2.0\"><channel>" + items + "</channel></rss>").encode()
        if url in d.SITEMAPS:
            rows = news_rows if (url == d.NEWS and news_rows is not None) else [(URL, PAST)]
            return 200, {"content-type": "application/xml"}, xml(rows, url == d.NEWS)
        return 200, {"content-type": "text/html", "x-robots-tag": "noindex" if noindex else ""}
        # page response handled by wrapper below
    def wrapped(url, **opts):
        result = http(url, **opts)
        if url not in d.SITEMAPS and not url.startswith(d.GSC) and url not in (d.INSPECT,d.RSS):
            html = f'<html><head><title>Test</title><link rel="canonical" href="{url}"><script type="application/ld+json">{{"@type":"NewsArticle"}}</script></head><body><h1>Test</h1></body></html>'
            return *result, html.encode()
        return result
    return wrapped, calls

class DiscoveryTests(unittest.TestCase):
    def run_mock(self, *, token="mock-token", submit=False, cohort=(), limit=20, **options):
        http, calls = mock(**options)
        report = d.run(token, d.PROPERTY, submit, cohort, limit, NOW, http)
        return report, calls

    def test_readonly_and_actual_status(self):
        report, calls = self.run_mock(registered=d.SITEMAPS)
        self.assertEqual(report["inspectedCount"], 1)
        self.assertEqual(report["observedIndexPass"], 1)
        self.assertEqual(report["technicalReadyCount"], 1)
        self.assertFalse(any(c[1] == "PUT" for c in calls))
        self.assertTrue(all(not c[2] for c in calls if c[0].startswith(d.ORIGIN)))

    def test_only_missing_valid_sitemap_submitted(self):
        report, calls = self.run_mock(submit=True, registered=(d.SITEMAPS[0], d.SITEMAPS[2]))
        puts = [c for c in calls if c[1] == "PUT"]
        self.assertEqual(len(puts), 1)
        self.assertIn(d.urllib.parse.quote(d.NEWS, safe=""), puts[0][0])
        self.assertTrue(report["sitemaps"][1]["submissionAccepted"])

    def test_no_resubmission(self):
        _, calls = self.run_mock(submit=True, registered=d.SITEMAPS)
        self.assertFalse(any(c[1] == "PUT" for c in calls))

    def test_no_auth_is_not_indexed_and_no_google_calls(self):
        report, calls = self.run_mock(token=None)
        self.assertEqual(report["inspectedCount"], 0)
        self.assertFalse(report["googleAuthorized"])
        self.assertFalse(any(c[0].startswith(d.GSC) or c[0] == d.INSPECT for c in calls))

    def test_stale_news_blocks_writes(self):
        report, calls = self.run_mock(submit=True, news_rows=[(URL, (NOW-dt.timedelta(days=3)).isoformat())])
        self.assertIn("error", report["sitemaps"][1])
        self.assertFalse(any(c[1] == "PUT" for c in calls))

    def test_future_news_blocks_writes(self):
        report, calls = self.run_mock(submit=True, news_rows=[(URL, (NOW+dt.timedelta(hours=1)).isoformat())])
        self.assertIn("error", report["sitemaps"][1])
        self.assertFalse(any(c[1] == "PUT" for c in calls))

    def test_duplicate_news_blocks_writes(self):
        report, calls = self.run_mock(submit=True, news_rows=[(URL, PAST),(URL, PAST)])
        self.assertIn("duplicate", report["sitemaps"][1]["error"])
        self.assertFalse(any(c[1] == "PUT" for c in calls))

    def test_empty_news_skips_submission(self):
        report, calls = self.run_mock(submit=True, registered=(d.SITEMAPS[0], d.SITEMAPS[2]), news_rows=[])
        self.assertEqual(report["sitemaps"][1]["submissionSkipped"], "empty sitemap")
        self.assertFalse(any(c[1] == "PUT" for c in calls))

    def test_empty_news_still_discovers_analyses_from_rss(self):
        analysis = d.ORIGIN + "/aktual/analize/new-analysis/"
        report, calls = self.run_mock(news_rows=[], rss_rows=[(analysis, PAST)])
        self.assertEqual(report["rss"]["fresh48h"], 1)
        self.assertEqual(report["candidateCount"], 1)
        self.assertEqual(report["articles"][0]["url"], analysis)
        self.assertFalse(report["articles"][0]["listedInNewsSitemap"])
        self.assertEqual(report["inspectedCount"], 1)

    def test_news_milliseconds_and_rss_seconds_deduplicate(self):
        report, _ = self.run_mock(news_rows=[(URL, PAST.replace("+00:00", ".123+00:00"))], rss_rows=[(URL, PAST)])
        self.assertNotIn("error", report["rss"])
        self.assertEqual(report["candidateCount"], 1)
        self.assertTrue(report["articles"][0]["listedInArticleSitemap"])

    def test_rss_external_and_future_links_ignored(self):
        report, _ = self.run_mock(news_rows=[], rss_rows=[("https://example.com/evil",PAST),(URL,(NOW+dt.timedelta(days=1)).isoformat())])
        self.assertEqual(report["rss"]["ignoredItems"],2)
        self.assertEqual(report["candidateCount"],0)

    def test_quota_stops_inspection_not_public_check(self):
        report, calls = self.run_mock(error_at=d.INSPECT, cohort=[{"url":OTHER,"publishedAt":(NOW-dt.timedelta(days=3)).isoformat()}])
        self.assertEqual(len([c for c in calls if c[0] == d.INSPECT]),1)
        self.assertEqual(len(report["articles"]),2)
        self.assertEqual(report["inspectedCount"],0)
        self.assertEqual(report["technicalReadyCount"],2)

    def test_noindex_is_not_ready(self):
        report, _ = self.run_mock(noindex=True)
        self.assertEqual(report["technicalReadyCount"],0)

    def test_age_bands_and_limit(self):
        cohort = [{"url":d.ORIGIN + f"/aktual/vijesti/c{i}/","publishedAt":(NOW-dt.timedelta(hours=h)).isoformat()} for i,h in enumerate([2,25,100,180])]
        report, calls = self.run_mock(cohort=cohort, limit=4)
        self.assertEqual([x["ageBand"] for x in report["articles"]],["0-24h","24-72h","72-168h","168h+"])
        self.assertEqual(len([c for c in calls if c[0] == d.INSPECT]),4)
        self.assertEqual(len(report["cohort"]),5)

    def test_invalid_cohort_no_writes(self):
        http,calls=mock()
        with self.assertRaises(d.Rejection):
            d.run("mock-token",d.PROPERTY,True,[{"url":"https://operator.gnk-asg.hr/aktual/a/","publishedAt":PAST}],20,NOW,http)
        self.assertFalse(any(c[1]=="PUT" for c in calls))

    def test_external_and_private_paths_rejected(self):
        for url in ["https://gnk-asg.hr.evil.com/aktual/a/","https://gnk-asg.hr/aktual/api/private/",
                    "https://gnk-asg.hr/aktual/%2e%2e/admin/", "https://gnk-asg.hr/aktual/a/?secret=1"]:
            self.assertFalse(d.public_article(url))

    def test_wrong_content_type_and_dtd_rejected(self):
        for ctype, body in [("text/html",b"<html>error</html>"),("application/xml",b'<!DOCTYPE urlset [<!ENTITY x "x">]><urlset/>')]:
            with self.assertRaises(d.Rejection):
                d.read_sitemap(d.NEWS,NOW,lambda *a,**kw:(200,{"content-type":ctype},body))

if __name__ == "__main__":
    unittest.main()

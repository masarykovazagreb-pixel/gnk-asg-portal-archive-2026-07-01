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


class PerformanceTests(unittest.TestCase):
    def mock_performance(self, *, gaps=(), missing_surfaces=(), error_at=None,
                         missing_current=False, different_aggregation=False):
        calls = []
        last = dt.date(2026, 12, 23)
        def http(url, method="GET", token=None, data=None, max_bytes=0):
            calls.append((url, method, bool(token), data))
            self.assertTrue(url.endswith("/searchAnalytics/query"))
            self.assertEqual(method, "POST")
            self.assertTrue(token)
            self.assertEqual(data["dataState"], "final")
            if error_at == len(calls):
                raise d.Rejection("HTTP 429")
            search_type = data["type"]
            dims = data["dimensions"]
            if dims == ["date"]:
                rows = [] if search_type in missing_surfaces else [
                    {"keys": [(last-dt.timedelta(days=i)).isoformat()],
                     "clicks":1,"impressions":10,"ctr":0.1, **({} if search_type=="googleNews" else {"position":20})}
                    for i in range(14) if i not in gaps]
                return 200, {}, json.dumps({"rows":rows,"responseAggregationType":"byProperty"}).encode()
            current = data["endDate"] == last.isoformat()
            if dims == ["page"]:
                rows = [
                    {"keys":[URL],"clicks":4,"impressions":20,"ctr":.2,"position":15},
                    {"keys":[OTHER],"clicks":0,"impressions":5,"ctr":0,"position":38},
                ]
            elif dims == ["device"]:
                rows = [{"keys":["MOBILE"],"clicks":2,"impressions":10,"ctr":0.2,"position":8}]
            elif missing_current and current:
                rows = []
            else:
                clicks, impressions = (10,100) if current else (15, 80)
                rows = [{"clicks":clicks,"impressions":impressions,"ctr":clicks/impressions,
                         **({} if search_type=="googleNews" else {"position":12 if current else 18})}]
            aggregate = "byProperty" if current and different_aggregation else "byPage"
            return 200, {}, json.dumps({"rows":rows,"responseAggregationType":aggregate}).encode()
        return http, calls

    def test_exact_windows_and_read_only_queries(self):
        http,calls=self.mock_performance()
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        self.assertNotIn("error",report)
        windows=report["surfaces"]["web"]["periods"]
        self.assertEqual(windows["previous"],{"start":"2026-12-10","end":"2026-12-16"})
        self.assertEqual(windows["current"],{"start":"2026-12-17","end":"2026-12-23"})
        self.assertEqual(set(report["surfaces"]),{"web","image","news","googleNews"})
        self.assertEqual(len(calls),26)
        self.assertEqual(report["aktualDevicesHR"]["current"][0]["keys"],["MOBILE"])
        self.assertTrue(all(c[1]=="POST" and c[0].endswith("/searchAnalytics/query") for c in calls))
        self.assertEqual(report["surfaces"]["web"]["segments"]["aktual"]["delta"]["impressions"],20)
        self.assertEqual(report["surfaces"]["web"]["segments"]["aktual"]["delta"]["averagePositionChange"],-6)
        self.assertEqual(report["surfaces"]["web"]["segments"]["aktual"]["delta"]["ctrPercentagePoints"],-8.75)

    def test_does_not_make_up_news_position(self):
        http,_=self.mock_performance()
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        news=report["surfaces"]["googleNews"]["segments"]["aktual"]
        self.assertNotIn("position",news["current"])
        self.assertNotIn("averagePositionChange",news["delta"])

    def test_missing_dates_not_zero_or_comparable(self):
        http,calls=self.mock_performance(gaps=(2,),missing_surfaces=("news","googleNews"))
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        self.assertFalse(report["surfaces"]["web"]["periods"]["available"])
        self.assertFalse(report["surfaces"]["news"]["periods"]["available"])
        self.assertEqual(report["brandQueriesHR"],{})
        self.assertEqual(len(calls),4)

    def test_no_returned_row_is_unknown_not_zero(self):
        http,_=self.mock_performance(missing_current=True)
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        actual=report["surfaces"]["web"]["segments"]["aktual"]
        self.assertIsNone(actual["current"])
        self.assertFalse(actual["delta"]["comparable"])

    def test_query_page_counts_are_not_serp_rank(self):
        http,calls=self.mock_performance()
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        pages=report["brandQueriesHR"]["GNK ASG"]["current"]
        self.assertEqual(pages["returnedPageCount"],2)
        self.assertEqual(pages["pagesWithAveragePositionAtMost30"],1)
        self.assertIn("not a live SERP",report["limits"])
        query_call=next(c[3] for c in calls if c[3]["dimensions"]==["page"])
        filters=query_call["dimensionFilterGroups"][0]["filters"]
        self.assertIn(d.filter_value("country","HRV","equals"),filters)
        self.assertIn(d.filter_value("query",d.BRAND_QUERIES["GNK ASG"]),filters)

    def test_no_operator_for_prefix_property(self):
        http,_=self.mock_performance()
        report=d.performance_report(d.ORIGIN+"/","mock-token",NOW,http)
        self.assertNotIn("operatorHost",report["surfaces"]["web"]["segments"])

    def test_stops_after_quota_error(self):
        http,calls=self.mock_performance(error_at=3)
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        self.assertEqual(len(calls),3)
        self.assertEqual(report["error"],"HTTP 429")

    def test_no_auth_no_request(self):
        http,calls=self.mock_performance()
        with self.assertRaises(d.Rejection):
            d.performance_report(d.PROPERTY,None,NOW,http)
        self.assertEqual(calls,[])

    def test_inconsistent_aggregation_not_compared(self):
        http,_=self.mock_performance(different_aggregation=True)
        report=d.performance_report(d.PROPERTY,"mock-token",NOW,http)
        self.assertIn("aggregation changed",report["error"])

    def test_zero_baseline_no_percent_growth_claim(self):
        result=d.performance_delta({"clicks":0,"impressions":0,"ctr":0},
                                   {"clicks":1,"impressions":10,"ctr":.1})
        self.assertIsNone(result["clicksPercent"])
        self.assertIsNone(result["impressionsPercent"])



class EditorialStudyTests(unittest.TestCase):
    def row(self, i, verdict="PASS", words=400, age=30, **extra):
        return {"url": d.ORIGIN + f"/aktual/analize/study-{i}/",
                "publishedAt": (NOW - dt.timedelta(hours=age)).isoformat(),
                "live": {"technicalReady": True, "editorial": {
                    "language": "hr", "kind": "analize", "section": "gospodarstvo",
                    "wordCount": words, "titleCharacters": 52, "externalHostCount": 2,
                    "termPresence": {"GNK ASG": True}, "bodyFingerprint": f"{i:064x}"}},
                "googleIndex": {"verdict": verdict}, **extra}

    def report(self, rows, observed=NOW):
        return {"property": d.PROPERTY, "observedAt": observed.isoformat(),
                "articles": rows, "cohort": [{"url": r["url"], "publishedAt": r["publishedAt"]} for r in rows]}

    def test_extracts_only_semantic_article_body(self):
        html = """<html lang="hr"><head><title>GNK ASG – naslov</title></head>
        <body><nav><p>not content</p></nav><article><header><p>ignore header</p></header>
        <p>Prva rečenica <a href="https://example.com/a">izvor</a>.</p>
        <h2>Drugi naslov</h2><p>Nermin Sefić</p>
        <aside><p>promo promo</p></aside><p hidden>hidden</p>
        <footer><p>links</p></footer></article><article><p>short</p></article></body></html>"""
        parser = d.ArticleContent()
        parser.feed(html)
        data = parser.measures(URL)
        self.assertEqual(data["wordCount"], 7)
        self.assertEqual(data["language"], "hr")
        self.assertTrue(data["termPresence"]["Nermin Sefić"])
        self.assertEqual(data["externalHostCount"], 1)
        self.assertNotIn("Prva", json.dumps(data))

    def test_no_article_is_unknown_not_zero_words(self):
        parser = d.ArticleContent()
        parser.feed("<body><p>site navigation</p></body>")
        self.assertIsNone(parser.measures(URL))

    def test_section_must_be_unambiguous(self):
        self.assertEqual(d.content_section([{"@type": "AnalysisNewsArticle", "articleSection": "Ekonomija"}]), "ekonomija")
        self.assertIsNone(d.content_section([{"@type": "Article", "articleSection": "Ekonomija"},
                                            {"@type": "Article", "articleSection": "Sport"}]))

    def test_unknown_not_failure_and_small_cell_suppressed(self):
        rows = [self.row(1), self.row(2, "FAIL"), self.row(3, None)]
        result = d.editorial_study([self.report(rows)])
        cell = next(x for x in result["cells"] if x["factor"] == "wordCount")
        self.assertEqual((cell["pass"], cell["nonpass"], cell["unknown"]), (1, 1, 1))
        self.assertIsNone(cell["passPercent"])

    def test_rates_only_for_ten_known_and_dedup(self):
        rows = [self.row(i, "PASS" if i < 8 else "NEUTRAL") for i in range(10)]
        rows.append(self.row(11, "PARTIAL"))
        result = d.editorial_study([self.report(rows), self.report(rows)])
        cell = next(x for x in result["cells"] if x["factor"] == "wordCount")
        self.assertEqual(result["uniqueUrlAgeObservations"], 11)
        self.assertEqual((cell["known"], cell["unknown"], cell["passPercent"]), (10, 1, 80.0))
        self.assertEqual(sum(result["observedPublicationsByLocalDateLowerBound"].values()), 11)

    def test_latest_observation_within_same_band(self):
        earlier = self.row(1, "FAIL")
        later = self.row(1, "PASS")
        result = d.editorial_study([self.report([earlier]), self.report([later], NOW + dt.timedelta(hours=1))])
        cell = next(x for x in result["cells"] if x["factor"] == "wordCount")
        self.assertEqual((cell["pass"], cell["nonpass"]), (1, 0))

    def test_bands_language_section_are_not_pooled(self):
        rows = [self.row(1), self.row(2, age=5), self.row(3)]
        rows[2]["live"]["editorial"]["section"] = "sport"
        result = d.editorial_study([self.report(rows)])
        self.assertEqual(len([x for x in result["cells"] if x["factor"] == "wordCount"]), 3)

    def test_no_auth_and_technical_failures(self):
        rows = [self.row(1, None), self.row(2)]
        rows[1]["live"]["technicalReady"] = False
        result = d.editorial_study([self.report(rows)])
        self.assertEqual(result["skipped"]["notTechnicalReady"], 1)
        self.assertTrue(all(x["known"] == 0 and x["passPercent"] is None for x in result["cells"]))

    def test_conflicting_dates_excluded(self):
        a, b = self.row(1), self.row(1, age=35)
        result = d.editorial_study([self.report([a]), self.report([b], NOW + dt.timedelta(hours=1))])
        self.assertFalse(result["cells"])
        self.assertEqual(result["skipped"]["conflictingPublicationDate"], 1)

    def test_exact_duplicate_fingerprint_counts_groups_not_copies(self):
        rows = [self.row(1), self.row(2)]
        rows[1]["live"]["editorial"]["bodyFingerprint"] = rows[0]["live"]["editorial"]["bodyFingerprint"]
        result = d.editorial_study([self.report(rows)])
        self.assertEqual(result["exactDuplicateBodyGroupsObserved"], 1)


class ProfileTests(unittest.TestCase):
    def run_profiles(self, *, copy=None, filing=None, change=None, headers=None, status=200):
        calls = []
        graph = [{"@id": url + suffix, "@type": kind, "name": name, "url": url}
                 for url, (suffix, kind, name) in d.PROFILE_IDS.items()]
        if change:
            change(graph)
        document = ("https://www.coloradosos.gov/biz/ViewImage.do?masterFileId="
                    + d.COLORADO_ENTITY + "&amp;fileId=" + d.COLORADO_FILING)
        def http(url, **opts):
            calls.append((url, opts))
            content = (copy if copy is not None else
                       f'Colorado Entity ID {d.COLORADO_ENTITY}')
            href = document if filing is None else filing
            html = (f'<html><head><title>Profile</title><link rel="canonical" href="{url}">'
                    '<link rel="icon" href="/favicon.svg">'
                    f'<script type="application/ld+json">{json.dumps({"@graph": graph})}</script>'
                    '</head><body><h1>Profile</h1>'
                    f'<p>{content}</p><a href="{href}">Registry</a></body></html>')
            return status, headers or {"content-type": "text/html"}, html.encode()
        return d.profile_report(http), calls

    def test_profile_only_gets_known_urls_no_credentials(self):
        report, calls = self.run_profiles()
        self.assertEqual(report["technicalReadyCount"], 3)
        self.assertEqual(report["editorialReviewCount"], 0)
        self.assertEqual([x[0] for x in calls], list(d.PROFILE_IDS))
        self.assertTrue(all(x[1] == {"max_bytes": 5_000_000} for x in calls))
        self.assertFalse(report["googleAuthorized"])

    def test_legacy_phrase_flags_separate_from_technical_readiness(self):
        report, _ = self.run_profiles(copy="Sestrinske tvrtke uključuju GNK DINAMO; s matičnom tvrtkom GNK ASG. 整个")
        self.assertEqual(report["technicalReadyCount"], 3)
        self.assertEqual(report["editorialReviewCount"], 3)
        self.assertEqual(len(report["profiles"][0]["reviewFlags"]), 3)

    def test_hydration_is_not_visible_copy_or_source_link(self):
        report, _ = self.run_profiles(copy='<script>matična tvrtka GNK ASG 20238180649</script>')
        self.assertFalse(report["profiles"][0]["reviewFlags"])
        self.assertFalse(report["profiles"][-1]["coloradoEntityIdInCopy"])
        self.assertTrue(report["profiles"][-1]["editorialReviewRequired"])

    def test_fraudulent_filing_lookalike_not_accepted(self):
        report, _ = self.run_profiles(filing="https://www.coloradosos.gov.example.org/biz/ViewImage.do?masterFileId=20238180649&amp;fileId=20261442447")
        self.assertFalse(report["profiles"][-1]["official2025FilingLinked"])
        self.assertEqual(report["editorialReviewCount"], 1)

    def test_graph_identity_cross_profile_drift(self):
        report, _ = self.run_profiles(change=lambda graph: graph[1].update(name="Different Organization"))
        self.assertEqual(report["technicalReadyCount"], 0)
        self.assertFalse(report["profiles"][0]["allProfileIdentitiesConsistent"])

    def test_compatible_repeated_identity_is_consistent(self):
        report, _ = self.run_profiles(change=lambda graph: graph.append(dict(graph[0])))
        self.assertEqual(report["technicalReadyCount"], 3)

    def test_conflicting_repeat_is_not_consistent(self):
        report, _ = self.run_profiles(change=lambda graph: graph.append({**graph[0], "url": "https://example.org"}))
        self.assertEqual(report["technicalReadyCount"], 0)

    def test_machine_readable_relationship_claim_needs_review(self):
        report, _ = self.run_profiles(change=lambda graph: graph[1].update(
            subOrganization=[{"@type": "Organization", "name": "GNK DINAMO Ltd."}]))
        self.assertEqual(report["technicalReadyCount"], 3)
        self.assertEqual(report["editorialReviewCount"], 3)
        self.assertIn("structured_legacy_relationship_claim", report["profiles"][0]["reviewFlags"])

    def test_noindex_and_non_200_fail(self):
        report, _ = self.run_profiles(headers={"content-type":"text/html","x-robots-tag":"noindex"})
        self.assertEqual(report["technicalReadyCount"], 0)
        report, _ = self.run_profiles(status=302)
        self.assertEqual(report["technicalReadyCount"], 0)
        self.assertTrue(all("error" in x for x in report["profiles"]))


if __name__ == "__main__":
    unittest.main()

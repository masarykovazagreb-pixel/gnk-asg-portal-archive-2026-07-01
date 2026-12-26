#!/usr/bin/env python3
"""Official Google discovery and indexing diagnostics for the existing Aktual writer.
No publishing, scheduled jobs, Indexing API misuse, or ranking claims.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ORIGIN = "https://gnk-asg.hr"
PROPERTY = "sc-domain:gnk-asg.hr"
NEWS = ORIGIN + "/aktual/news-sitemap.xml"
RSS = ORIGIN + "/aktual/api/rss/central"
SITEMAPS = (ORIGIN + "/aktual/sitemap.xml", NEWS, ORIGIN + "/aktual/image-sitemap.xml")
GSC = "https://www.googleapis.com/webmasters/v3/sites/"
INSPECT = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9",
      "n": "http://www.google.com/schemas/sitemap-news/0.9"}
MAX_XML = 52_428_800


class Rejection(Exception):
    pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def request(url, method="GET", token=None, data=None, max_bytes=2_000_000):
    # Credentials may be sent only to these two documented Google API origins.
    if token and not (url.startswith(GSC) or url == INSPECT):
        raise Rejection("Refusing to send credentials outside the Google API")
    headers = {"User-Agent": "AktualDiscoveryAudit/1.0", "Accept": "*/*"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if data is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(data).encode()
    opener = urllib.request.build_opener(NoRedirect())
    try:
        with opener.open(urllib.request.Request(url, data, headers, method=method), timeout=20) as res:
            body = res.read(max_bytes + 1)
            if len(body) > max_bytes:
                raise Rejection("Response exceeds configured size limit")
            return res.status, {k.lower(): v for k, v in res.headers.items()}, body
    except urllib.error.HTTPError as exc:
        # Never log the body or request headers: Google responses can contain private information.
        raise Rejection(f"HTTP {exc.code}") from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise Rejection("Network or timeout error") from None


def parse_date(value):
    try:
        date = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        if date.tzinfo is None:
            raise ValueError()
        return date.astimezone(dt.timezone.utc)
    except (AttributeError, ValueError, TypeError):
        raise Rejection("Invalid timestamp; timezone required") from None


def public_article(url):
    if not isinstance(url, str):
        return False
    try:
        parsed = urllib.parse.urlsplit(url)
    except ValueError:
        return False
    return (parsed.scheme == "https" and parsed.netloc == "gnk-asg.hr"
            and parsed.path.startswith("/aktual/") and not parsed.query and not parsed.fragment
            and len(parsed.path.split("/")) >= 4
            and not re.search(r"/(?:api|admin|deploy|slike|objave-slike|editorial-media)(?:/|$)", parsed.path, re.I)
            and "%" not in parsed.path and "\\" not in parsed.path
            and not any(x in (".", "..") for x in parsed.path.split("/")))


def read_sitemap(url, now, http=request):
    _, headers, raw = http(url, max_bytes=MAX_XML)
    # The owned endpoints return UTF-8 XML. Reject DTD/entity declarations before parsing.
    if "xml" not in headers.get("content-type", "").lower():
        raise Rejection("Sitemap did not return XML")
    try:
        xml = raw.decode("utf-8-sig")
        if re.search(r"<!\s*(?:DOCTYPE|ENTITY)", xml, re.I):
            raise Rejection("Sitemap contains forbidden DTD/entity declaration")
        root = ET.fromstring(xml)
    except (UnicodeError, ET.ParseError):
        raise Rejection("Malformed sitemap XML") from None
    if root.tag != "{%s}urlset" % NS["s"]:
        raise Rejection("Expected a sitemap urlset")
    rows = root.findall("s:url", NS)
    if len(rows) > 50_000 or (url == NEWS and len(rows) > 1_000):
        raise Rejection("Sitemap exceeds URL limit")
    seen, cohort = set(), []
    for row in rows:
        loc = row.findtext("s:loc", default="", namespaces=NS)
        if not loc.startswith(ORIGIN + "/aktual/") or urllib.parse.urlsplit(loc).netloc != "gnk-asg.hr":
            raise Rejection("Sitemap contains out-of-scope URL")
        if loc in seen:
            raise Rejection("Sitemap contains duplicate URL")
        seen.add(loc)
        if url == NEWS:
            at = row.findtext("n:news/n:publication_date", namespaces=NS)
            title = row.findtext("n:news/n:title", default="", namespaces=NS)
            publisher = row.findtext("n:news/n:publication/n:name", default="", namespaces=NS)
            language = row.findtext("n:news/n:publication/n:language", default="", namespaces=NS)
            age = now - parse_date(at)
            if (not public_article(loc) or not title.strip() or not publisher.strip()
                    or not language.strip() or age < dt.timedelta(0) or age > dt.timedelta(days=2)):
                raise Rejection("Invalid, stale or future-dated News sitemap entry")
            cohort.append({"url": loc, "publishedAt": at})
    return {"url": url, "urlCount": len(rows)}, cohort, seen


def same_second(a, b):
    # RSS publishes RFC 822 second precision; News XML may retain milliseconds.
    return parse_date(a).replace(microsecond=0) == parse_date(b).replace(microsecond=0)


def read_rss(now, http=request):
    _, headers, raw = http(RSS, max_bytes=10_000_000)
    if not any(x in headers.get("content-type", "").lower() for x in ("xml", "rss")):
        raise Rejection("RSS did not return XML")
    try:
        xml = raw.decode("utf-8-sig")
        if re.search(r"<!\s*(?:DOCTYPE|ENTITY)", xml, re.I):
            raise Rejection("RSS contains forbidden DTD/entity declaration")
        root = ET.fromstring(xml)
    except (UnicodeError, ET.ParseError):
        raise Rejection("Malformed RSS XML") from None
    if root.tag != "rss" or root.find("channel") is None:
        raise Rejection("Expected RSS 2.0 channel")
    items = root.findall("channel/item")
    if len(items) > 1000:
        raise Rejection("Unexpected RSS size")
    found, ignored = {}, 0
    for item in items:
        url = item.findtext("link", default="")
        try:
            date = parsedate_to_datetime(item.findtext("pubDate", default=""))
            if date.tzinfo is None or date > now or not public_article(url):
                raise ValueError()
            date = date.astimezone(dt.timezone.utc)
        except (ValueError, TypeError, AttributeError, OverflowError):
            ignored += 1
            continue
        if url in found and found[url] != date:
            raise Rejection("RSS contains conflicting publication dates")
        found[url] = date
    recent = [{"url": url, "publishedAt": at.isoformat()} for url, at in found.items() if now - at <= dt.timedelta(days=14)]
    return {"url": RSS, "itemCount": len(items), "validUnique": len(found), "ignoredItems": ignored,
            "fresh48h": sum(now - at <= dt.timedelta(days=2) for at in found.values())}, recent


class PageSignals(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonicals, self.robots, self.schemas = [], [], []
        self.in_ld, self.ld = False, []
        self.title, self.h1 = False, False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "link" and "canonical" in (values.get("rel") or "").lower().split():
            self.canonicals.append(values.get("href"))
        if tag == "meta" and (values.get("name") or "").lower() in ("robots", "googlebot"):
            self.robots.append(values.get("content") or "")
        if tag == "script" and (values.get("type") or "").lower() == "application/ld+json":
            self.in_ld, self.ld = True, []
        if tag == "title":
            self.title = True
        if tag == "h1":
            self.h1 = True

    def handle_data(self, data):
        if self.in_ld:
            self.ld.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.in_ld:
            self.in_ld = False
            try:
                self.schemas.append(json.loads("".join(self.ld)))
            except ValueError:
                self.schemas.append(None)


def structured_types(value):
    if isinstance(value, list):
        return {kind for child in value for kind in structured_types(child)}
    if not isinstance(value, dict):
        return set()
    value_types = value.get("@type", [])
    if isinstance(value_types, str):
        value_types = [value_types]
    if not isinstance(value_types, list):
        value_types = []
    return set(x for x in value_types if isinstance(x, str)) | structured_types(value.get("@graph", []))


def page_check(url, http=request):
    _, headers, raw = http(url, max_bytes=5_000_000)
    if "text/html" not in headers.get("content-type", ""):
        raise Rejection("Article did not return HTML")
    parser = PageSignals()
    parser.feed(raw.decode("utf-8", errors="replace"))
    robots = " ".join(parser.robots + [headers.get("x-robots-tag", "")])
    signals = {"selfCanonical": parser.canonicals == [url],
            "noindexDetected": bool(re.search(r"\b(?:noindex|none)\b", robots, re.I)),
            "titlePresent": parser.title, "h1Present": parser.h1,
            "articleSchema": bool(structured_types(parser.schemas) &
                                  {"NewsArticle", "Article", "OpinionNewsArticle", "AnalysisNewsArticle", "BlogPosting"}),
            "invalidJsonLd": None in parser.schemas}
    signals["technicalReady"] = (signals["selfCanonical"] and not signals["noindexDetected"]
                                 and signals["titlePresent"] and signals["h1Present"]
                                 and signals["articleSchema"] and not signals["invalidJsonLd"])
    return signals


def google_json(url, token, http, method="GET", data=None):
    _, _, body = http(url, method=method, token=token, data=data)
    try:
        response = json.loads(body) if body else {}
        if not isinstance(response, dict):
            raise Rejection("Unexpected Google API response")
        return response
    except (ValueError, UnicodeError):
        raise Rejection("Google API response was not JSON") from None


def inspect_url(url, property_, token, http):
    result = google_json(INSPECT, token, http, "POST",
                         {"inspectionUrl": url, "siteUrl": property_, "languageCode": "en-US"})
    detail = result.get("inspectionResult")
    index = detail.get("indexStatusResult") if isinstance(detail, dict) else None
    if not isinstance(index, dict):
        raise Rejection("Google did not return index status")
    return {k: index[k] for k in ("verdict", "coverageState", "indexingState", "robotsTxtState",
                                  "pageFetchState", "lastCrawlTime", "googleCanonical", "userCanonical") if k in index}


def run(token, property_, submit, cohort, limit, now, http=request):
    report = {"observedAt": now.isoformat(), "property": property_, "sitemaps": [], "articles": [],
              "googleAuthorized": bool(token), "errors": []}
    sitemap_api = GSC + urllib.parse.quote(property_, safe="") + "/sitemaps"
    enrolled = None
    if token:
        try:
            response = google_json(sitemap_api, token, http)
            rows = response.get("sitemap", [])
            if not isinstance(rows, list) or not all(isinstance(x, dict) and isinstance(x.get("path"), str) for x in rows):
                raise Rejection("Invalid Google sitemap registry response")
            enrolled = {x["path"]: x for x in rows}
        except Rejection as err:
            report["errors"].append({"stage": "Google sitemap registry", "error": str(err)})
    candidates, sitemap_urls = {}, {}
    for row in cohort:
        if not isinstance(row, dict) or not public_article(row.get("url")):
            raise Rejection("Cohort contains an invalid article URL")
        at = parse_date(row.get("publishedAt"))
        if at > now:
            raise Rejection("Cohort contains a future publication")
        if row["url"] in candidates and parse_date(candidates[row["url"]]["publishedAt"]) != at:
            raise Rejection("Conflicting cohort publication timestamps")
        candidates[row["url"]] = {"url": row["url"], "publishedAt": row["publishedAt"]}
    for sitemap in SITEMAPS:
        item = {"url": sitemap}
        try:
            result, fresh, seen = read_sitemap(sitemap, now, http)
            sitemap_urls[sitemap] = seen
            item.update(result)
            if any(x["url"] in candidates and not same_second(candidates[x["url"]]["publishedAt"], x["publishedAt"]) for x in fresh):
                raise Rejection("Cohort publication date conflicts with News sitemap")
            candidates.update({x["url"]: x for x in fresh})
            if enrolled is not None:
                saved = enrolled.get(sitemap)
                item["registeredBefore"] = saved is not None
                if saved is not None:
                    item["google"] = {k: saved[k] for k in ("lastSubmitted", "lastDownloaded", "isPending",
                                                           "warnings", "errors") if k in saved}

        except Rejection as err:
            item["error"] = str(err)
        report["sitemaps"].append(item)
    # The News feed can legitimately be empty when editors publish analyses,
    # commentary and press releases. The existing public RSS supplies these too.
    try:
        report["rss"], recent = read_rss(now, http)
        for row in recent:
            previous = candidates.get(row["url"])
            if previous and not same_second(previous["publishedAt"], row["publishedAt"]):
                raise Rejection("RSS publication timestamp conflicts with cohort or News XML")
        for row in recent:
            candidates.setdefault(row["url"], row)
    except Rejection as err:
        report["rss"] = {"url": RSS, "error": str(err)}
    # No write until the registry and all live sitemap checks have completed.
    if submit and enrolled is not None and not any("error" in x for x in report["sitemaps"]):
        for item in report["sitemaps"]:
            if item["registeredBefore"]:
                continue
            if not item["urlCount"]:
                item["submissionSkipped"] = "empty sitemap"
                continue
            try:
                google_json(sitemap_api + "/" + urllib.parse.quote(item["url"], safe=""), token, http, "PUT")
                item["submissionAccepted"] = True
            except Rejection as err:
                item["error"] = str(err)
                break
    # Round-robin across age bands so the entire quota is not consumed by new posts.
    bands = [[], [], [], []]
    for row in sorted(candidates.values(), key=lambda x: parse_date(x["publishedAt"]), reverse=True):
        age = (now - parse_date(row["publishedAt"])).total_seconds() / 3600
        band = 0 if age < 24 else 1 if age < 72 else 2 if age < 168 else 3
        bands[band].append({**row, "ageHours": round(age, 2), "ageBand": ("0-24h", "24-72h", "72-168h", "168h+")[band]})
    report["candidateCount"] = len(candidates)
    # Persist this public URL/date list privately between executions; the rolling
    # News sitemap alone cannot supply 72-hour and 7-day observations.
    report["cohort"] = sorted((x for x in candidates.values() if now - parse_date(x["publishedAt"]) <= dt.timedelta(days=14)),
                              key=lambda x: (x["publishedAt"], x["url"]), reverse=True)
    google_available = enrolled is not None
    while any(bands) and len(report["articles"]) < limit:
        for band in bands:
            if not band or len(report["articles"]) >= limit:
                continue
            row = band.pop(0)
            for k, sitemap in (("listedInArticleSitemap", SITEMAPS[0]), ("listedInNewsSitemap", NEWS),
                               ("listedInImageSitemap", SITEMAPS[2])):
                row[k] = row["url"] in sitemap_urls[sitemap] if sitemap in sitemap_urls else None
            try:
                row["live"] = page_check(row["url"], http)
            except Rejection as err:
                row["liveError"] = str(err)
            if google_available:
                try:
                    row["googleIndex"] = inspect_url(row["url"], property_, token, http)
                except Rejection as err:
                    row["inspectionError"] = str(err)
                    # Stop Google calls on auth/quota/transient failures for this execution.
                    google_available = False
            report["articles"].append(row)
    report["observedIndexPass"] = sum(x.get("googleIndex", {}).get("verdict") == "PASS" for x in report["articles"])
    report["inspectedCount"] = sum("googleIndex" in x for x in report["articles"])
    report["technicalReadyCount"] = sum(x.get("live", {}).get("technicalReady", False) for x in report["articles"])
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--property", choices=[PROPERTY, ORIGIN + "/"], default=PROPERTY)
    parser.add_argument("--cohort", help="Private prior audit report or JSON array of {url,publishedAt} from verified publication records")
    parser.add_argument("--limit", type=int, choices=range(1, 51), default=20, metavar="1..50")
    parser.add_argument("--submit-missing", action="store_true", help="Register only missing valid sitemap URLs using authorized Google API")
    args = parser.parse_args()
    token = os.environ.get("GSC_ACCESS_TOKEN")
    if args.submit_missing and not token:
        parser.error("--submit-missing requires an authorized GSC_ACCESS_TOKEN")
    try:
        cohort = []
        if args.cohort:
            with open(args.cohort, encoding="utf-8") as file:
                cohort = json.load(file)
            if isinstance(cohort, dict):
                cohort = cohort.get("cohort")
            if not isinstance(cohort, list):
                raise Rejection("Cohort must be an array or a prior audit report")
        report = run(token, args.property, args.submit_missing, cohort, args.limit, dt.datetime.now(dt.timezone.utc))
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 2 if (report["errors"] or "error" in report["rss"] or any("error" in x for x in report["sitemaps"])
                     or any("liveError" in x or "inspectionError" in x or not x.get("live", {}).get("technicalReady") for x in report["articles"])) else 0
    except (Rejection, OSError, ValueError) as err:
        print("Discovery audit failed: " + (str(err) if isinstance(err, Rejection) else type(err).__name__), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Official Google discovery and indexing diagnostics for the existing Aktual writer.
No publishing, scheduled jobs, Indexing API misuse, or ranking claims.
"""
import argparse
import datetime as dt
import json
import hashlib
from collections import Counter, defaultdict
import math
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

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
            and not re.search(r"/(?:api|admin|deploy|slike|objave-slike|editorial-media)(/|$)", parsed.path, re.I)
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


# Deliberately only measure semantic article text. Raw text is never persisted.
WORD = re.compile(r"[^\W_]+(?:[-’'][^\W_]+)*", re.UNICODE)
EDITORIAL_TERMS = {
    "GNK ASG": r"(?i)\bgnk[- ]+asg\b",
    "Aktual Media": r"(?i)\baktual[ ]+media\b",
    "Nermin Sefić": r"(?i)\bnermin[ ]+sefi[cć]\b",
    "GNK Dinamo Ltd": r"(?i)\bgnk[ ]+dinamo[ ]+ltd\b",
}
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
OMIT = set("nav aside footer script style template noscript figure form button svg header".split())
TEXT_TAGS = set("p li blockquote h2 h3 h4".split())


class ArticleContent(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.articles = []
        self.language = None
        self.title_parts = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "html":
            lang = (values.get("lang") or "").lower().strip()
            self.language = lang if re.fullmatch(r"[a-z]{2,3}(?:-[a-z0-9]{2,8})*", lang) else None
        parent = self.stack[-1] if self.stack else (None, None, False, False)
        _, article, omitted, has_text = parent
        if tag == "article" and article is None:
            article = {"parts": [], "domains": set()}
            self.articles.append(article)
        omitted = (omitted or tag in OMIT or "hidden" in values
                   or (values.get("aria-hidden") or "").lower() == "true"
                   or bool(re.search(r"(?:display\s*:\s*none|visibility\s*:\s*hidden)", values.get("style") or "", re.I)))
        has_text = has_text or tag in TEXT_TAGS
        if tag == "a" and article is not None and not omitted and has_text:
            try:
                link = urllib.parse.urlsplit(values.get("href") or "")
                host = (link.hostname or "").lower()
                if link.scheme in ("https", "http") and host and host != "gnk-asg.hr" and not host.endswith(".gnk-asg.hr"):
                    article["domains"].add(host)
            except ValueError:
                pass
        if tag not in VOID:
            self.stack.append((tag, article, omitted, has_text))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        if not self.stack:
            return
        tag, article, omitted, has_text = self.stack[-1]
        if tag == "title":
            self.title_parts.append(data)
        if article is not None and not omitted and has_text:
            article["parts"].append(data)

    def measures(self, url):
        # If several article elements exist, use the longest one; no main/body
        # fallback that could silently count the entire portal or related cards.
        if not self.articles:
            return None
        article = max(self.articles, key=lambda a: len(WORD.findall(" ".join(a["parts"]))))
        text = " ".join(article["parts"])
        words = WORD.findall(text)
        if not words:
            return None
        title = " ".join(" ".join(self.title_parts).split())
        return {"language": self.language,
                "kind": urllib.parse.urlsplit(url).path.split("/")[2],
                "wordCount": len(words), "titleCharacters": len(title) if title else None,
                "externalHostCount": len(article["domains"]),
                "termPresence": {k: bool(re.search(v, text + " " + title)) for k, v in EDITORIAL_TERMS.items()},
                "bodyFingerprint": hashlib.sha256(" ".join(w.casefold() for w in words).encode()).hexdigest()}


def content_section(schemas):
    # Only use a single unambiguous publisher-supplied articleSection string.
    def visit(value):
        if isinstance(value, list):
            for item in value:
                yield from visit(item)
        elif isinstance(value, dict):
            kinds = value.get("@type", [])
            if isinstance(kinds, str):
                kinds = [kinds]
            if isinstance(kinds, list) and any(k in ("NewsArticle", "Article", "OpinionNewsArticle", "AnalysisNewsArticle", "BlogPosting") for k in kinds):
                section = value.get("articleSection")
                if isinstance(section, str) and 0 < len(section.strip()) <= 80:
                    yield section.strip().casefold()
            yield from visit(value.get("@graph", []))
    sections = set(visit(schemas))
    return next(iter(sections)) if len(sections) == 1 else None


def length_band(n):
    return "<300" if n < 300 else "300-699" if n < 700 else "700-1199" if n < 1200 else "1200+"


def count_band(n):
    return "1-5" if n <= 5 else "6-15" if n <= 15 else "16-30" if n <= 30 else "31+"


def editorial_study(snapshots):
    """Offline observational cohorts. Never treat missing index verdicts as failures."""
    latest, publications, conflicting = {}, {}, set()
    for snapshot in snapshots:
        if not isinstance(snapshot, dict) or snapshot.get("property") not in (PROPERTY, ORIGIN + "/"):
            raise Rejection("Expected a private discovery report for the owned property")
        if not isinstance(snapshot.get("articles"), list) or not isinstance(snapshot.get("cohort"), list):
            raise Rejection("Discovery report has no article/cohort arrays")
        observed = parse_date(snapshot.get("observedAt"))
        for row in snapshot["cohort"] + snapshot["articles"]:
            if not isinstance(row, dict) or not public_article(row.get("url")):
                raise Rejection("Invalid study article URL")
            at = parse_date(row.get("publishedAt"))
            url = row["url"]
            if at > observed:
                raise Rejection("Future publication in study")
            if url in publications and not same_second(publications[url].isoformat(), at.isoformat()):
                conflicting.add(url)
            publications[url] = at
        for row in snapshot["articles"]:
            url, at = row["url"], parse_date(row["publishedAt"])
            age = (observed - at).total_seconds() / 3600
            if age >= 168:
                continue
            band = "0-24h" if age < 24 else "24-72h" if age < 72 else "72-168h"
            key = (url, band)
            if key not in latest or observed > latest[key][0]:
                latest[key] = (observed, row)
    tz = ZoneInfo("Europe/Zagreb")
    daily = Counter(at.astimezone(tz).date().isoformat() for url, at in publications.items() if url not in conflicting)
    groups = defaultdict(Counter)
    skipped = Counter()
    seen_fingerprints = defaultdict(set)
    for (url, band), (_, row) in latest.items():
        if url in conflicting:
            skipped["conflictingPublicationDate"] += 1
            continue
        live = row.get("live") or {}
        content = live.get("editorial") or {}
        words = content.get("wordCount")
        lang, kind = content.get("language"), content.get("kind")
        if not isinstance(words, int) or isinstance(words, bool) or words <= 0 or not lang or not kind:
            skipped["contentUnavailable"] += 1
            continue
        fingerprint = content.get("bodyFingerprint")
        if isinstance(fingerprint, str) and re.fullmatch(r"[a-f0-9]{64}", fingerprint):
            seen_fingerprints[fingerprint].add(url)
        if not live.get("technicalReady"):
            skipped["notTechnicalReady"] += 1
            continue
        verdict = (row.get("googleIndex") or {}).get("verdict")
        outcome = "pass" if verdict == "PASS" else "nonpass" if verdict in ("FAIL", "NEUTRAL") else "unknown"
        base = (band, lang, kind, content.get("section") or "unknown")
        factors = {"wordCount": length_band(words)}
        title = content.get("titleCharacters")
        if isinstance(title, int) and title > 0:
            factors["titleCharacters"] = "<45" if title < 45 else "45-69" if title < 70 else "70+"
        links = content.get("externalHostCount")
        if isinstance(links, int) and links >= 0:
            factors["externalLinkedHosts"] = "0" if links == 0 else "1" if links == 1 else "2+"
        for term, present in (content.get("termPresence") or {}).items():
            if term in EDITORIAL_TERMS and isinstance(present, bool):
                factors["term:" + term] = "present" if present else "absent"
        # This is a lower bound from captured cohorts, not actual full-day output.
        day = publications[url].astimezone(tz).date().isoformat()
        factors["observedDailyPublicationsLowerBound"] = count_band(daily[day])
        for factor, value in factors.items():
            groups[(*base, factor, value)][outcome] += 1
    cells = []
    for (band, lang, kind, topic, factor, value), count in sorted(groups.items()):
        known = count["pass"] + count["nonpass"]
        cells.append({"ageBand": band, "language": lang, "kind": kind, "section": topic,
                      "factor": factor, "bucket": value, "pass": count["pass"], "nonpass": count["nonpass"],
                      "unknown": count["unknown"], "known": known,
                      "passPercent": round(100 * count["pass"] / known, 1) if known >= 10 else None})
    return {"mode": "editorial-observational-study", "snapshotCount": len(snapshots),
            "uniqueUrlAgeObservations": len(latest), "skipped": dict(skipped),
            "observedPublicationsByLocalDateLowerBound": dict(sorted(daily.items())),
            "exactDuplicateBodyGroupsObserved": sum(len(urls) > 1 for urls in seen_fingerprints.values()),
            "minimumKnownPerCell": 10, "cells": cells,
            "limitations": ["Latest available observation per URL and age band; not exact time of indexing.",
                            "PASS is Google's inspection verdict, not a rank or guarantee; unknown excluded.",
                            "Counts from sampled cohorts, incomplete capture; no causal conclusions.",
                            "Technical-ready pages only; text/link features are HTML proxies, not quality scores.",
                            "Compare like age, language, section and type; small cells suppressed."]}


def page_check(url, http=request):
    _, headers, raw = http(url, max_bytes=5_000_000)
    if "text/html" not in headers.get("content-type", ""):
        raise Rejection("Article did not return HTML")
    parser = PageSignals()
    html = raw.decode("utf-8", errors="replace")
    parser.feed(html)
    content = ArticleContent()
    content.feed(html)
    editorial = content.measures(url)
    if editorial is not None:
        editorial["section"] = content_section(parser.schemas)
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
    signals["editorial"] = editorial
    return signals


# Entity profiles are separate from NewsArticle validation.  The expected IDs
# are the existing public V10 graph identities; do not generate new identities.
PROFILE_IDS = {
    ORIGIN + "/aktual/nermin-sefic": ("#person", "Person", "Nermin Sefić"),
    ORIGIN + "/aktual/gnk-asg": ("#org", "Organization", "GNK ASG d.o.o."),
    ORIGIN + "/aktual/gnk-dinamo": ("#org", "Organization", "GNK Dinamo Ltd"),
}
COLORADO_ENTITY = "20238180649"
COLORADO_FILING = "20261442447"


class ProfileSignals(PageSignals):
    """HTML evidence only. No script/hydration strings counted as page copy."""
    def __init__(self):
        super().__init__()
        self.skips = []
        self.words, self.links, self.icons = [], [], []

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        values = dict(attrs)
        if tag in {"head", "script", "style", "template", "noscript", "svg"}:
            self.skips.append(tag)
        if tag == "link" and "icon" in (values.get("rel") or "").lower().split():
            self.icons.append(values.get("href"))
        if tag == "a" and not self.skips and values.get("href"):
            self.links.append(values["href"])

    def handle_data(self, data):
        super().handle_data(data)
        if not self.skips:
            self.words.append(data)

    def handle_endtag(self, tag):
        super().handle_endtag(tag)
        if self.skips and self.skips[-1] == tag:
            self.skips.pop()


def graph_nodes(value):
    if isinstance(value, list):
        for child in value:
            yield from graph_nodes(child)
    elif isinstance(value, dict):
        if isinstance(value.get("@id"), str) and value.get("@type"):
            yield value
        yield from graph_nodes(value.get("@graph", []))


def identity_matches(nodes, url, suffix, kind, expected_name):
    matching = [n for n in nodes if n["@id"] == url + suffix]
    # JSON-LD permits multiple compatible declarations of a single @id.
    # Require consistent core fields, not a single physical declaration.
    def normalized(name):
        return " ".join(name.casefold().split()).rstrip(".") if isinstance(name, str) else None
    return bool(matching) and all(
        kind in (n["@type"] if isinstance(n["@type"], list) else [n["@type"]])
        and normalized(n.get("name")) == normalized(expected_name)
        and n.get("url") == url for n in matching)


def legacy_relation_claim(nodes):
    """Flag the exact observed relationship claim, not a verdict on legal ownership."""
    for node in nodes:
        if node["@id"] == ORIGIN + "/aktual/gnk-asg#org":
            relations, target = node.get("subOrganization", []), "gnk dinamo ltd"
        elif node["@id"] == ORIGIN + "/aktual/gnk-dinamo#org":
            relations, target = node.get("parentOrganization", []), "gnk asg d.o.o"
        else:
            continue
        if not isinstance(relations, list):
            relations = [relations]
        for relation in relations:
            if not isinstance(relation, dict):
                continue
            name = relation.get("name")
            if isinstance(name, str) and " ".join(name.casefold().split()).rstrip(".") == target:
                return True
            target_id = (ORIGIN + "/aktual/gnk-dinamo#org" if target == "gnk dinamo ltd"
                         else ORIGIN + "/aktual/gnk-asg#org")
            if relation.get("@id") == target_id:
                return True
    return False


def official_filing_link(link):
    try:
        u = urllib.parse.urlsplit(link)
        q = urllib.parse.parse_qs(u.query)
        return (u.scheme == "https" and u.netloc == "www.coloradosos.gov"
                and u.path == "/biz/ViewImage.do"
                and q.get("masterFileId") == [COLORADO_ENTITY]
                and q.get("fileId") == [COLORADO_FILING])
    except ValueError:
        return False


def profile_report(http=request):
    """Three fixed, public GET requests. No credentials, ranking or factual verdicts."""
    report = {"mode": "entity-profile-audit", "googleAuthorized": False,
              "profiles": [], "limitations": [
                  "HTML link, graph and phrase checks are not verification of ownership, financial figures or Google indexing.",
                  "Known wording flags need editorial review; a missing flag is not proof of factual accuracy.",
                  "No script hydration or CSS rendering evaluation; source HTML checks only."]}
    for url, (suffix, kind, expected_name) in PROFILE_IDS.items():
        row = {"url": url}
        report["profiles"].append(row)
        try:
            status, headers, raw = http(url, max_bytes=5_000_000)
            if status != 200 or "text/html" not in headers.get("content-type", "").lower():
                raise Rejection("Profile did not return HTTP 200 HTML")
            parser = ProfileSignals()
            parser.feed(raw.decode("utf-8", errors="replace"))
            parser.close()
            nodes = list(graph_nodes(parser.schemas))
            row["expectedIdentity"] = url + suffix
            row["identityConsistent"] = identity_matches(nodes, url, suffix, kind, expected_name)
            row["allProfileIdentitiesConsistent"] = all(identity_matches(nodes, p, *v)
                                                         for p, v in PROFILE_IDS.items())
            text = " ".join(" ".join(parser.words).split())
            row["reviewFlags"] = [flag for flag, pattern in {
                "legacy_sister_company_wording": r"sestrinske tvrtke uključuju GNK DINAMO",
                "legacy_parent_company_wording": r"matičn\w* tvrtk\w* GNK ASG",
                "stray_non_hr_text": "整个"
            }.items() if re.search(pattern, text, re.I)]
            if legacy_relation_claim(nodes):
                row["reviewFlags"].append("structured_legacy_relationship_claim")
            row["coloradoEntityIdInCopy"] = bool(re.search(r"(?<!\d)" + COLORADO_ENTITY + r"(?!\d)", text))
            row["official2025FilingLinked"] = any(official_filing_link(link) for link in parser.links)
            row["selfCanonical"] = parser.canonicals == [url]
            row["noindexDetected"] = bool(re.search(r"\b(?:noindex|none)\b",
                " ".join(parser.robots + [headers.get("x-robots-tag", "")]), re.I))
            row["faviconPresent"] = any(parser.icons)
            row["technicalReady"] = (row["selfCanonical"] and not row["noindexDetected"]
                and parser.title and parser.h1 and None not in parser.schemas
                and row["identityConsistent"] and row["allProfileIdentitiesConsistent"]
                and row["faviconPresent"])
            row["editorialReviewRequired"] = bool(row["reviewFlags"]) or (
                url.endswith("/gnk-dinamo") and not (
                    row["coloradoEntityIdInCopy"] and row["official2025FilingLinked"]))
        except Rejection as err:
            row["error"] = str(err)
    report["technicalReadyCount"] = sum(x.get("technicalReady", False) for x in report["profiles"])
    report["editorialReviewCount"] = sum(x.get("editorialReviewRequired", False) for x in report["profiles"])
    return report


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



# Search analytics is a separate, optional read-only pass. It must not be used
# as a live SERP position checker or as a claim about a hidden ranking algorithm.
CANONICAL_REGEX = r"^https://gnk-asg\.hr(/|$)"
AKTUAL_REGEX = r"^https://gnk-asg\.hr/aktual(/|$)"
OPERATOR_REGEX = r"^https://operator\.gnk-asg\.hr(/|$)"
BRAND_QUERIES = {
    "GNK ASG": r"(?i)^gnk[- ]+asg$",
    "Aktual Media": r"(?i)^aktual[ ]+media$",
    "Nermin Sefić": r"(?i)^nermin[ ]+sefi[cć]$",
    "GNK Dinamo Ltd": r"(?i)^gnk[ ]+dinamo[ ]+ltd\.?$",
}


def filter_value(dimension, expression, operator="includingRegex"):
    return {"dimension": dimension, "operator": operator, "expression": expression}


def analytics_query(property_, token, search_type, start, end, http, filters=(), dimensions=(), row_limit=100):
    endpoint = GSC + urllib.parse.quote(property_, safe="") + "/searchAnalytics/query"
    body = {"startDate": start.isoformat(), "endDate": end.isoformat(), "type": search_type,
            "dataState": "final", "aggregationType": "auto",
            "dimensions": list(dimensions), "rowLimit": row_limit}
    if filters:
        body["dimensionFilterGroups"] = [{"groupType": "and", "filters": list(filters)}]
    result = google_json(endpoint, token, http, "POST", body)
    rows = result.get("rows", [])
    if not isinstance(rows, list) or len(rows) > row_limit:
        raise Rejection("Unexpected Search Analytics rows")
    parsed = []
    for row in rows:
        if not isinstance(row, dict):
            raise Rejection("Invalid Search Analytics row")
        keys = row.get("keys", [])
        if not isinstance(keys, list) or len(keys) != len(dimensions) or not all(isinstance(k, str) for k in keys):
            raise Rejection("Unexpected Search Analytics dimensions")
        metrics = {}
        for key in ("clicks", "impressions", "ctr", "position"):
            val = row.get(key)
            if val is None and key == "position":
                continue  # Some Google surfaces do not provide average position.
            if (isinstance(val, bool) or not isinstance(val, (int, float))
                    or not math.isfinite(val) or val < 0 or (key == "ctr" and val > 1)):
                raise Rejection("Invalid Search Analytics metric")
            metrics[key] = val
        parsed.append({"keys": keys, **metrics})
    return {"rows": parsed, "responseAggregationType": result.get("responseAggregationType"),
            "rowLimitReached": len(parsed) == row_limit}


def finalized_windows(property_, token, search_type, now, http):
    # GSC reporting dates are in America/Los_Angeles, not the operator's timezone.
    today = now.astimezone(ZoneInfo("America/Los_Angeles")).date()
    start, end = today - dt.timedelta(days=30), today - dt.timedelta(days=1)
    result = analytics_query(property_, token, search_type, start, end, http,
                             dimensions=("date",), row_limit=40)
    dates = set()
    for row in result["rows"]:
        try:
            date = dt.date.fromisoformat(row["keys"][0])
        except ValueError:
            raise Rejection("Invalid Search Analytics date") from None
        if not start <= date <= end or date in dates:
            raise Rejection("Unexpected or duplicate Search Analytics date")
        dates.add(date)
    if not dates:
        return {"available": False, "reason": "No finalized date rows returned"}
    last = max(dates)
    expected = {last - dt.timedelta(days=i) for i in range(14)}
    info = {"latestFinalDate": last.isoformat(), "dateRowsReturned": len(dates),
            "latestDateAgeDays": (today - last).days}
    if not expected.issubset(dates):
        return {**info, "available": False, "reason": "Missing date rows in latest 14-day interval; do not treat as zero"}
    return {**info, "available": True,
            "previous": {"start": (last - dt.timedelta(days=13)).isoformat(), "end": (last - dt.timedelta(days=7)).isoformat()},
            "current": {"start": (last - dt.timedelta(days=6)).isoformat(), "end": last.isoformat()}}


def analytics_period(property_, token, search_type, interval, http, filters, dimensions=(), row_limit=100):
    return analytics_query(property_, token, search_type, dt.date.fromisoformat(interval["start"]),
                           dt.date.fromisoformat(interval["end"]), http, filters, dimensions, row_limit)


def aggregate_metrics(result):
    if not result["rows"]:
        return None  # No returned data is not evidence that the metric is zero.
    if len(result["rows"]) != 1:
        raise Rejection("Expected a single aggregate Search Analytics row")
    return {k: v for k, v in result["rows"][0].items() if k != "keys"}


def performance_delta(previous, current):
    if previous is None or current is None:
        return {"comparable": False, "reason": "A filtered period has no returned row"}
    delta = {"comparable": True}
    for key in ("clicks", "impressions"):
        delta[key] = current[key] - previous[key]
        delta[key + "Percent"] = round(100 * delta[key] / previous[key], 2) if previous[key] else None
    delta["ctrPercentagePoints"] = round(100 * (current["ctr"] - previous["ctr"]), 3)
    if "position" in previous and "position" in current:
        delta["averagePositionChange"] = round(current["position"] - previous["position"], 3)
    # These are descriptive patterns and investigation priorities, not causes.
    if delta["impressions"] >= 0 and delta["clicks"] < 0 and delta["ctrPercentagePoints"] < 0:
        delta["reviewPriority"] = "Review title/snippet relevance and search-result composition"
    elif delta["impressions"] < 0:
        delta["reviewPriority"] = "Check demand, affected queries/pages, indexing and technical access"
    else:
        delta["reviewPriority"] = "Continue monitoring; no causal attribution from comparison alone"
    return delta


def compare_aggregate(property_, token, search_type, windows, http, filters):
    results = {period: analytics_period(property_, token, search_type, windows[period], http, filters)
               for period in ("previous", "current")}
    prev, current = (aggregate_metrics(results[p]) for p in ("previous", "current"))
    if (prev is not None and current is not None
            and results["previous"]["responseAggregationType"] != results["current"]["responseAggregationType"]):
        raise Rejection("Search Analytics aggregation changed between periods")
    return {"previous": prev, "current": current,
            "aggregation": results["current"]["responseAggregationType"],
            "delta": performance_delta(prev, current)}


def brand_pages(result):
    seen = set()
    for row in result["rows"]:
        page = row["keys"][0]
        if page in seen or not re.match(CANONICAL_REGEX, page):
            raise Rejection("Unexpected or duplicate brand page")
        seen.add(page)
    return {"returnedPageCount": len(result["rows"]),
            "pagesWithAveragePositionAtMost30": sum(row.get("position", float("inf")) <= 30
                                                    and row["impressions"] > 0 for row in result["rows"]),
            "rowLimitReached": result["rowLimitReached"], "pages": result["rows"]}


def performance_report(property_, token, now, http=request):
    if not token:
        raise Rejection("Performance comparison requires authorized Search Console access")
    if property_ not in (PROPERTY, ORIGIN + "/"):
        raise Rejection("Unapproved Search Console property")
    report = {"observedAt": now.isoformat(), "property": property_, "dataState": "final",
              "reportingTimezone": "America/Los_Angeles", "surfaces": {}, "brandQueriesHR": {},
              "limits": "API rows may be omitted; average position is not a live SERP or count of simultaneous top-30 results; page-filtered aggregates can count several URLs from the same search"}
    try:
        # Distinguish the canonical domain, Aktual portal and possible operator
        # visibility; never sum these overlapping page-filtered aggregates.
        for search_type in ("web", "image", "news", "googleNews"):
            windows = finalized_windows(property_, token, search_type, now, http)
            surface = {"periods": windows, "segments": {}}
            report["surfaces"][search_type] = surface
            if not windows["available"]:
                continue
            segments = {"aktual": AKTUAL_REGEX}
            if search_type == "web":
                segments["canonicalHost"] = CANONICAL_REGEX
                if property_ == PROPERTY:
                    segments["operatorHost"] = OPERATOR_REGEX
            for name, regex in segments.items():
                surface["segments"][name] = compare_aggregate(
                    property_, token, search_type, windows, http, [filter_value("page", regex)])
            if search_type == "web":
                # Query the main editorial priorities before optional search surfaces.
                for name, query in BRAND_QUERIES.items():
                    filters = [filter_value("page", CANONICAL_REGEX),
                               filter_value("query", query),
                               filter_value("country", "HRV", "equals")]
                    report["brandQueriesHR"][name] = {
                        p: brand_pages(analytics_period(property_, token, "web", windows[p], http, filters, ("page",)))
                        for p in ("previous", "current")}
                filters = [filter_value("page", AKTUAL_REGEX),
                           filter_value("country", "HRV", "equals")]
                devices = {}
                for period in ("previous", "current"):
                    response = analytics_period(property_, token, "web", windows[period], http, filters, ("device",))
                    devices[period] = response["rows"]
                report["aktualDevicesHR"] = devices
    except Rejection as err:
        # Stop on the first API failure rather than retrying or inferring unseen values.
        report["error"] = str(err)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--property", choices=[PROPERTY, ORIGIN + "/"], default=PROPERTY)
    parser.add_argument("--cohort", help="Private prior audit report or JSON array of {url,publishedAt} from verified publication records")
    parser.add_argument("--limit", type=int, choices=range(1, 51), default=20, metavar="1..50")
    parser.add_argument("--submit-missing", action="store_true", help="Register only missing valid sitemap URLs using authorized Google API")
    parser.add_argument("--performance-only", action="store_true", help="Read finalized Google search performance; no submission or URL inspection")
    parser.add_argument("--editorial-study", nargs="+", metavar="PRIVATE_REPORT", help="Offline matched content cohorts from prior private discovery JSON reports; no network")
    parser.add_argument("--entity-only", action="store_true", help="Read three public entity profiles; verify identity, canonical and source-link signals")
    args = parser.parse_args()
    if args.entity_only:
        if args.editorial_study or args.performance_only or args.submit_missing or args.cohort:
            parser.error("--entity-only is a separate read-only mode")
        report = profile_report()
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 2 if report["technicalReadyCount"] != len(PROFILE_IDS) or report["editorialReviewCount"] else 0
    if args.editorial_study:
        if args.performance_only or args.submit_missing or args.cohort:
            parser.error("--editorial-study is a separate offline mode")
        try:
            snapshots = []
            for path in args.editorial_study:
                with open(path, encoding="utf-8") as file:
                    snapshots.append(json.load(file))
            print(json.dumps(editorial_study(snapshots), ensure_ascii=False, indent=2))
            return 0
        except (Rejection, OSError, ValueError, TypeError) as err:
            print("Editorial study failed: " + (str(err) if isinstance(err, Rejection) else type(err).__name__), file=sys.stderr)
            return 2
    token = os.environ.get("GSC_ACCESS_TOKEN")
    if (args.submit_missing or args.performance_only) and not token:
        parser.error("Google API mode requires an authorized GSC_ACCESS_TOKEN")
    if args.performance_only and (args.submit_missing or args.cohort):
        parser.error("--performance-only is separate from discovery/submission modes")
    try:
        if args.performance_only:
            report = performance_report(args.property, token, dt.datetime.now(dt.timezone.utc))
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return 2 if "error" in report or not report["surfaces"].get("web", {}).get("periods", {}).get("available") else 0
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

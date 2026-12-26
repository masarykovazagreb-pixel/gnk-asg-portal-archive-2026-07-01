# AKTUAL — official Google discovery, v1

**Stage: isolated review; not a production deployment or an indexing result.**
Coordinates editorial and technical work via issue #645. Uses the existing
`gnk-asg.hr/aktual/` canonical publishing flow and adds no writer, cron, deployment,
third-party model, paid service, or new public route.

## What this adds

`scripts/aktual-google-discovery-v1.py` validates the currently published XML sitemaps
(article, News and image) against their expected origin, format, duplicate-URL limits
and, for News, the rolling 48-hour original-publication window. It also reads the
existing central RSS as a discovery source for analyses, comments and press releases.
The audit records membership in the article, News and image sitemaps per sampled
URL. It samples recent
articles and checks returned HTML, self-canonical, noindex, title, H1 and article
JSON-LD. These are technical indicators, not a Google ranking score. It records
Google's actual URL Inspection verdict, coverage, crawl and canonical fields
only when the official API is authorized. A PASS is reported as the API verdict,
not treated as proof of impressions or a particular position.

With an authorized webmasters token and explicit `--submit-missing`, the tool
checks Google's existing sitemap registry and registers only previously absent,
nonempty, validated sitemap URLs. It does not resubmit already registered XML,
and does not send article URLs to Google's restricted Indexing API. Any sitemap
validation failure inhibits all submissions. No production site files are modified. RSS is used only as a public discovery input
for this audit, not automatically submitted as a sitemap.

## Run locally or under the existing authorized operator

Python 3.10+; standard library only. Offline tests:

    python3 scripts/test-aktual-google-discovery-v1.py

Live technical audit without credentials:

    python3 scripts/aktual-google-discovery-v1.py --limit 20

For Google registry/inspection data, use a short-lived access token supplied
through the operator's approved secret mechanism as `GSC_ACCESS_TOKEN`.
The verified property is either `sc-domain:gnk-asg.hr` (default) or
`https://gnk-asg.hr/` (select with `--property`). Read-only scope suffices
for diagnostic reads; sitemap submission needs the webmasters scope.

    python3 scripts/aktual-google-discovery-v1.py --limit 20 --cohort /private/previous-audit.json

For a one-time registration of missing sitemaps, when explicitly authorized:

    python3 scripts/aktual-google-discovery-v1.py --submit-missing --limit 20

Never put OAuth credentials, raw Search Console output, or private cohort files
into this public repository. Save output privately, atomically, on successful
execution. Use the previous report's `cohort` field or a verified publication
manifest as the next input. The cohort accumulates recent URLs and original
publication timestamps for up to 14 days, enabling 24h, 72h and seven-day
observations after entries leave the News sitemap. The sample is bounded and
round-robin across age bands; it is not a full-domain census. Preserve historic
observations independently so later checks do not overwrite prior evidence.

## Integration and measurements

1. Confirm production exact SHA and actual sitemap responses. The existing V10
   renderer already outputs NewsArticle/Article and sitemap/RSS data from the
   publication snapshot; avoid parallel generators and duplicate writers.
2. Run read-only with existing authorized Search Console access. Resolve any
   invalid XML, redirect, canonical mismatch, noindex, or missing schema at its
   source. Register only missing sitemaps.
3. Attach the bounded audit to the existing approved operator, not a second cron,
   after validating permissions and existing release gates. Feed actual published
   URLs from the existing writer (including comments and analyses, not fake news).
   Do not automatically publish or rewrite editorial content.
4. Compare matched publication cohorts at 24h/72h/7d: number checked, Google
   index verdict, last crawl and canonical; separately compare Search Console
   impressions, clicks and average positions by country/device. Do not equate
   crawl with indexing or index with ranking. A no-token run has no Google
   inspection evidence. Stop API calls on quota/auth/transient errors.

## Public observation (26 December 2026)

The live News sitemap returned an empty urlset. The public central RSS returned
111 unique entries, of which 52 were published in the preceding 48 hours (30
analyses, seven comments, 15 press releases). A current analysis had a self
canonical, index/follow robots, one H1 and AnalysisNewsArticle JSON-LD. This is
why the pilot now consumes RSS as well as News sitemap data. Do not recategorize
comments or promotional announcements as news for search visibility. The findings
are public technical observations, not Google indexing or ranking evidence.

Official references:
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap
- https://developers.google.com/search/docs/appearance/structured-data/article
- https://developers.google.com/webmaster-tools/v1/sitemaps/submit
- https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect
- https://developers.google.com/search/apis/indexing-api/v3/using-api
- https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl

No hidden priority/ranking tags, deprecated sitemap pings, simulated searches,
manufactured backlinks, quota avoidance, or claims of guaranteed placement.

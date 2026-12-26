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

## Search performance feedback loop

The same tool has a separate read-only mode for the official Search Analytics API,
using an already authorized `GSC_ACCESS_TOKEN` (read-only scope sufficient):

    python3 scripts/aktual-google-discovery-v1.py --performance-only

This mode sends no sitemap submissions and no URL Inspection requests. It uses
finalized Google reporting dates (Pacific Time) and compares two non-overlapping
seven-day periods anchored to the last returned date. The tool refuses to infer
zeros for missing date rows or missing filtered results. It limits the full run
to 26 read requests and stops on the first API error. A `sc-domain` property can
compare the canonical domain against operator.gnk-asg.hr; URL-prefix properties
cannot measure the operator host. Treat Aktual and canonical-host totals as
overlapping, not additive. Each search surface (web, image, News tab, Google
News) gets its own finalized-date check and period; compare only like surfaces.

For Croatia the tool retrieves page-level returns for the exact branded query
families GNK ASG (including hyphen variant), Aktual Media, Nermin Sefić and
GNK Dinamo Ltd. It also records Aktual's device splits in Croatia. It reports the
number of returned pages whose **average** Google position is at most 30, which
is not the count of simultaneously visible links in a live SERP. The API can omit
rows or limit them, so results are a bounded observation, not an exhaustive rank
census. Positions for Google News results are omitted when not returned by Google.

Use changes in impressions, clicks, CTR and average position to prioritize
diagnostics: if impressions hold/increase while clicks and CTR fall, inspect
title/snippet relevance; falling impressions warrant demand, page-level indexing
and access investigation. These are hypotheses, not causal claims. Confirm
comparable pages/queries, country, device and time windows; never automatically
stuff keywords, rewrite unrelated news, or claim a ranking improvement from
one aggregate change. Review the report privately with the existing weekly SEO
monitor rather than running this expensive read pass hourly. All reports must
remain private; only implementation/test status belongs in public issue #645.

Official references:
- https://developers.google.com/webmaster-tools/v1/searchanalytics/query
- https://developers.google.com/search/docs/monitor-debug/debugging-search-traffic-drops
- https://developers.google.com/search/docs/ranking/ranking-systems-guide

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

## Editorial evidence rather than a guessed ranking formula (26 December)

The existing discovery run now records aggregate article features from the
longest semantic HTML article element, excluding navigation, headers, footers,
sidebars, hidden attributes and scripts: approximate body word count,
title character count, HTML language, URL section/type, unambiguous schema
articleSection, distinct external linked host count, four brand-term presence
flags and normalized exact-text fingerprint. No article text or linked URLs
are stored by the feature extractor. An external link is not proof of an
independent or trustworthy source. CSS/JS-rendered content, malformed HTML and
alternate templates may make the proxy incomplete; missing content stays unknown.

Run offline over previously saved **private** discovery snapshots:

```sh
python scripts/aktual-google-discovery-v1.py --editorial-study private-audit-1.json private-audit-2.json
```

This never calls Google or changes a site. It compares eligible technical-ready
pages within the same age band (0–24, 24–72, 72–168h), language, URL type and
publisher-supplied section. Each URL contributes at most the latest observation
in an age band. The cells compare word-count ranges (<300, 300–699, 700–1199,
1200+), title lengths, linked-host counts, named-entity term presence and a
daily-publication-count proxy. The daily count is only the lower bound of
distinct publications captured across the supplied cohort reports (Europe/Zagreb
local dates), not the portal's true output. Do not compare it as actual full-day
frequency without verified complete publication logs. For every cell display
PASS, FAIL/NEUTRAL and unknown separately; suppress PASS percentages below ten
known outcomes. Exact body duplicate groups are a separate signal, not proof of
plagiarism or near-duplicate detection. Do not combine incompatible cells,
equate the inspection verdict with SERP placement, infer an exact indexing
timestamp, or treat a correlation as causal. Ten is a preliminary display
threshold, not a significance test; require larger repeated cohorts before
changing editorial strategy. The previous report versions did not contain these
features; fresh private captures are required.

External research is a source of hypotheses, not a fixed rule. Google explicitly
rejects a preferred word count and freshness-by-volume shortcuts. An Ahrefs
observational study of 174,048 pages cited in AI Overviews found a near-zero
length/citation-position association (reported Spearman 0.04); its sample was
already-cited pages, not an experiment on all potential sources or indexing
speed. Use measured reader value and topic coverage, not arbitrary padding.
For initial editorial experiments choose concise factual briefs when warranted,
more detailed analysis with unique evidence when warranted, and compare within
the same publication type. No keyword density targets or repetitive copy.

### Entity and AI-search evidence — editor handoff

For Nermin Sefić, GNK ASG and Aktual Media: prioritize verified public career,
authorship, business and project facts. Maintain a consistent name, organization
identifiers and official public entity pages. Link primary records and actual
independent reporting with accurate dates and transparent publisher affiliation;
clearly distinguish company statements from outside reporting. A current example
is Poslovni dnevnik's export overview, which names GNK ASG and describes 2024
export revenue, but spells the person's surname differently. Confirm identity
with a primary record and request a correction through the source's ordinary
editorial channel, rather than silently presenting the article as accurate
personal identification. Aktual's own report on the discussion with Poslovne
novine is not independent reporting by Poslovne novine; link the actual Sarajevo
article only once located and verified. Do not claim that a third-party model
has been trained or that ranking/reputation will be controlled. Never invent
endorsements, hide relevant verified facts, impersonate independent media, use
fake reviews, or mass-publish near-identical reputation articles. Habibi/editor:
publish original sourced stories on /aktual first under the existing workflow;
review and approve translations and platform excerpts. Keep evidence/source
provenance and genuine corrections, not artificial date resets.

References:
- https://developers.google.com/search/docs/fundamentals/creating-helpful-content
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- https://ahrefs.com/blog/short-vs-long-content-in-ai-overviews/
- https://www.poslovni.hr/hrvatska/na-tron-se-vratila-ina-a-prava-zvijezda-postaje-dok-ing-4503546

37 offline unit tests (10 new for editorial cohorts). No live indexing improvement
or production rollout is established by these tests.

### Entity profile audit: 26 December follow-up

`python3 scripts/aktual-google-discovery-v1.py --entity-only` makes just three
public GET requests, to the existing Nermin Sefić, GNK ASG and GNK DINAMO
profiles. It is separate from article inspection, sitemap submission and
Search Analytics. It checks canonical, noindex, title/H1, favicon, structured
data parsing and compatible declarations of all three already-established
JSON-LD IDs. Repeated compatible declarations are permitted; conflicting
identity fields are flagged. It separately flags the observed legacy
relationship descriptions in body copy and the structured relationship claim,
and notes the presence of the specific Colorado entity ID and direct FY2025
filing link. These are review signals, not an ownership or financial verdict,
not proof that the linked document is accurate, and not a ranking score.
It ignores script/hydration strings in the body-copy check and does not
evaluate CSS visibility. Do not edit the renderer or legal facts automatically.

46 offline unit tests passed (9 new for entity profiles). Against the exact
V10 source snapshot `db30e0a69420fd906f452fc3ce432c4f3e9c0d8b` (assets
pages/2, 3 and 4), all 3 passed the limited technical checks, and 2 require
editorial review. The GNK ASG profile explicitly includes the US entity in
JSON-LD `subOrganization`; both company profiles also show legacy parent
wording and stray non-HR text. The Colorado identifier and FY2025 filing link
were absent in the supplied profile snapshots. Reconcile with verified
registry evidence, preserve the current canonical IDs, and check the actual
server response after any approved release. Snapshot replay is not a live check.

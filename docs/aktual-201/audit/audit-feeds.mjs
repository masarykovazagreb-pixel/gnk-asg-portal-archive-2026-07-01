#!/usr/bin/env node
// Feed liveness audit with the production parser (feeds.js from isolated/aktual-v10-edge).
// Read-only. Usage: node audit-feeds.mjs [outDir]
// env: FEEDS_MODULE (path to feeds.js), EDITIONS, CATALOG, EXTRA ("label=path,label=path"), CANDIDATES, LIVE (live-editions.json), BASE
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const FEEDS_MODULE = process.env.FEEDS_MODULE || './vendor/feeds.js'
const { refresh, pool, parse } = await import(pathToFileURL(path.resolve(FEEDS_MODULE)).href)
const OUT = process.argv[2] || 'reports'
const BASE = (process.env.BASE || 'https://gnk-asg.hr').replace(/\/$/, '')
const CONCURRENCY = Number(process.env.CONCURRENCY || 5)
const UA = 'AktualMediaRSS/1.0 (+https://gnk-asg.hr/aktual/)'
const GOOGLE_BASE = (process.env.GOOGLE_BASE || 'https://news.google.com').replace(/\/$/, '')
const FALLBACK_LIMIT = Number(process.env.FALLBACK_LIMIT || 90)
fs.mkdirSync(OUT, { recursive: true })

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const editions = readJson(process.env.EDITIONS || 'editions.json')
const catalog = readJson(process.env.CATALOG || 'catalog.json')
const extras = (process.env.EXTRA || '').split(',').filter(Boolean).map((s) => { const i = s.indexOf('='); return { label: s.slice(0, i), catalog: readJson(s.slice(i + 1)) } })
const candidates = process.env.CANDIDATES && fs.existsSync(process.env.CANDIDATES) ? readJson(process.env.CANDIDATES) : {}
const live = process.env.LIVE && fs.existsSync(process.env.LIVE) ? readJson(process.env.LIVE) : null
const now = Date.now()

// ---- collect unique feed configurations -------------------------------------------------
const feeds = new Map() // key -> {url, linkOnly, match, name, language, category, usedBy: [{slug, origin, sourceCountry, regionalFallback}]}
function add(cfg, slug, origin) {
  const url = String(cfg.url || '').trim()
  if (!/^https:\/\//.test(url)) return
  const key = [url, cfg.linkOnly ? 'L' : 'F', String(cfg.match || '')].join('|')
  if (!feeds.has(key)) feeds.set(key, { url, linkOnly: !!cfg.linkOnly, match: cfg.match || '', name: cfg.name || '', language: cfg.language || '', category: cfg.category || '', usedBy: [] })
  feeds.get(key).usedBy.push({ slug, origin, sourceCountry: cfg.sourceCountry || '', regionalFallback: !!cfg.regionalFallback })
}
for (const [slug, list] of Object.entries(catalog)) for (const f of list) add(f, slug, 'baseline')
for (const ex of extras) for (const [slug, list] of Object.entries(ex.catalog)) for (const f of list) add(f, slug, ex.label)
for (const [slug, list] of Object.entries(candidates)) for (const f of list) add(f, slug, 'candidate')

// ---- probe ------------------------------------------------------------------------------
async function probe(f) {
  const started = Date.now()
  const meta = { status: 0, location: '', contentType: '', finalUrl: '', finalStatus: 0 }
  const recording = async (url, opts) => {
    const res = await fetch(url, opts)
    meta.status = res.status
    meta.location = res.headers.get('location') || ''
    meta.contentType = res.headers.get('content-type') || ''
    return res
  }
  const cfg = { url: f.url, name: f.name, language: f.language, category: f.category }
  if (f.linkOnly) cfg.linkOnly = true
  if (f.match) cfg.match = f.match
  let r
  try { r = await refresh(cfg, {}, now, 25, recording) } catch (e) { return { ...f, ok: false, http: 0, error: 'probe_exception:' + String(e?.message || e).slice(0, 80), ms: Date.now() - started } }
  const out = {
    url: f.url, name: f.name, language: f.language, category: f.category, linkOnly: f.linkOnly, match: f.match,
    usedBy: f.usedBy,
    ok: !!r.ok, http: r.http || meta.status, error: r.error || '', entries: r.items?.length || 0,
    latest: r.items?.[0]?.date || '', sampleTitles: (r.items || []).slice(0, 3).map((x) => x.title.slice(0, 140)),
    images: (r.items || []).filter((x) => x.image).length,
    location: meta.location, contentType: meta.contentType, ms: Date.now() - started,
  }
  // If production logic fails on a redirect or network error, test whether following redirects helps.
  if (!out.ok && (out.http >= 300 && out.http < 400 || out.error === 'network_or_parse' || out.http === 0)) {
    try {
      const res = await fetch(f.url, { headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml', 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15000) })
      meta.finalUrl = res.url || ''
      meta.finalStatus = res.status
      const body = await res.text()
      let items = []
      try { items = parse(body, now) } catch (e) { out.followError = String(e?.message || e).slice(0, 40) }
      if (f.linkOnly) {
        const host = new URL(f.url).hostname
        items = items.filter((t) => { try { return new URL(t.link).hostname === host } catch { return false } })
      }
      out.follow = { finalUrl: meta.finalUrl, status: meta.finalStatus, entries: items.length, latest: items[0]?.date || '' }
    } catch (e) { out.follow = { error: String(e?.message || e).slice(0, 80) } }
  }
  return out
}

// ---- Google News fallback simulation ----------------------------------------------------
const splitName = (name) => [...new Set([name, ...name.split(/\s*(?:&|\band\b|,)\s*/i).map((s) => s.trim()).filter((s) => s.length >= 3)])]
function googleUrl(terms, language, region, days) {
  const u = new URL(GOOGLE_BASE + '/rss/search')
  const q = terms.map((t) => '"' + t + '"').join(' OR ') + ' when:' + days + 'd'
  u.search = new URLSearchParams({ q, hl: language === 'en' ? 'en-US' : language, gl: region, ceid: region + ':' + language })
  return u.href
}
async function googleProbe(terms, language, region, days) {
  const url = googleUrl(terms, language, region, days)
  try {
    const res = await fetch(url, { headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(15000) })
    if (!res.ok) return { url, http: res.status, ok: false, error: 'http' }
    const body = await res.text()
    let items
    try { items = parse(body, now) } catch (e) { return { url, http: res.status, ok: false, error: String(e?.message || e).slice(0, 40) } }
    const lower = terms.map((t) => t.toLowerCase())
    const hits = items.filter((x) => lower.some((t) => x.title.toLowerCase().includes(t)))
    const publishers = {}
    for (const m of body.matchAll(/<source[^>]*>([^<]+)<\/source>/g)) publishers[m[1]] = (publishers[m[1]] || 0) + 1
    return { url, http: res.status, ok: hits.length > 0, entries: items.length, hits: hits.length, latest: hits[0]?.date || '', topPublishers: Object.entries(publishers).sort((a, b) => b[1] - a[1]).slice(0, 6) }
  } catch (e) { return { url, http: 0, ok: false, error: String(e?.message || e).slice(0, 80) } }
}

// ---- main -------------------------------------------------------------------------------
const list = [...feeds.values()]
const results = await pool(list, CONCURRENCY, probe)
results.sort((a, b) => a.url.localeCompare(b.url))

const keyOf = (r) => [r.url, r.linkOnly ? 'L' : 'F', String(r.match || '')].join('|')
const byUrl = new Map(results.map((r) => [keyOf(r), r]))
const perEdition = {}
for (const [slug, cfgs] of Object.entries(catalog)) {
  const rows = cfgs.map((c) => byUrl.get([c.url, c.linkOnly ? 'L' : 'F', String(c.match || '')].join('|'))).filter(Boolean)
  perEdition[slug] = { configured: cfgs.length, working: rows.filter((r) => r.ok).length, entries: rows.reduce((a, r) => a + r.entries, 0), failing: rows.filter((r) => !r.ok).map((r) => ({ name: r.name, url: r.url, http: r.http, error: r.error, follow: r.follow || null })) }
}

// Which editions need the fallback? Those the live site shows with fewer than 100 items (P0 and expansion bands).
const liveBySlug = new Map((live?.editions || []).map((e) => [e.slug, e]))
const displayedOf = (slug) => { const v = liveBySlug.get(slug)?.local?.items; return Number.isFinite(v) ? v : -1 }
const needFallback = Object.keys(editions)
  .filter((slug) => { const n = displayedOf(slug); return n >= 0 && n < 100 })
  .sort((a, b) => displayedOf(a) - displayedOf(b))
  .slice(0, FALLBACK_LIMIT)
const fallback = await pool(needFallback, 2, async (slug) => {
  const e = editions[slug]
  const base = catalog[slug] || []
  const enTerms = splitName(e.en)
  const current = !base.some((f) => f.language === 'en') || base.length < 3 ? await googleProbe([e.en], 'en', 'US', 5) : null
  const proposedEn = await googleProbe(enTerms, 'en', 'US', 7)
  const localTerms = e.lang !== 'en' ? splitName(e.name) : []
  const proposedLocal = localTerms.length ? await googleProbe(localTerms, e.lang, e.code, 7) : null
  return { slug, name: e.name, en: e.en, lang: e.lang, configured: base.length, currentEnFallback: current, proposedEn, proposedLocal }
})

const summary = {
  checkedAt: new Date(now).toISOString(),
  egress: 'GitHub Actions runner (not Cloudflare production egress)',
  uniqueFeeds: results.length,
  working: results.filter((r) => r.ok).length,
  failing: results.filter((r) => !r.ok).length,
  failingByReason: {},
  redirecting: results.filter((r) => !r.ok && r.http >= 300 && r.http < 400).length,
  redirectFixable: results.filter((r) => !r.ok && r.follow && r.follow.entries > 0).length,
  baselineFeeds: results.filter((r) => r.usedBy.some((u) => u.origin === 'baseline')).length,
  baselineWorking: results.filter((r) => r.usedBy.some((u) => u.origin === 'baseline') && r.ok).length,
  editionsWithNoWorkingBaselineFeed: Object.entries(perEdition).filter(([, v]) => v.configured > 0 && v.working === 0).map(([k]) => k),
  editionsWithZeroConfiguredFeeds: Object.entries(perEdition).filter(([, v]) => v.configured === 0).map(([k]) => k),
  fallbackTested: fallback.length,
  fallbackCurrentEnWorks: fallback.filter((f) => f.currentEnFallback?.ok).length,
  fallbackProposedEnWorks: fallback.filter((f) => f.proposedEn?.ok).length,
  fallbackProposedLocalWorks: fallback.filter((f) => f.proposedLocal?.ok).length,
  fallbackProposedEnHits: fallback.reduce((a, f) => a + (f.proposedEn?.hits || 0), 0),
}
for (const r of results.filter((x) => !x.ok)) { const k = r.http >= 300 && r.http < 400 ? 'redirect_' + r.http : (r.error || 'http_' + r.http); summary.failingByReason[k] = (summary.failingByReason[k] || 0) + 1 }

fs.writeFileSync(path.join(OUT, 'feeds-audit.json'), JSON.stringify({ summary, feeds: results, perEdition, fallback }, null, 1))
const cols = ['url', 'name', 'language', 'category', 'linkOnly', 'ok', 'http', 'error', 'entries', 'latest', 'images', 'location', 'followFinalUrl', 'followEntries', 'usedBy', 'ms']
const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s }
const lines = [cols.join(',')]
for (const r of results) lines.push([r.url, r.name, r.language, r.category, r.linkOnly, r.ok, r.http, r.error, r.entries, r.latest, r.images, r.location, r.follow?.finalUrl || '', r.follow?.entries ?? '', r.usedBy.map((u) => u.slug + '(' + u.origin + ')').join(' '), r.ms].map(esc).join(','))
fs.writeFileSync(path.join(OUT, 'feeds-audit.csv'), lines.join('\n') + '\n')
fs.writeFileSync(path.join(OUT, 'fallback-audit.json'), JSON.stringify({ summary, fallback }, null, 1))
console.log(JSON.stringify(summary, null, 1))
process.exit(0)

#!/usr/bin/env node
// Live audit of Aktual Media on gnk-asg.hr: 201 editions, sync status, displayed news, page SEO, root SEO.
// Read-only. No secrets. Usage: node audit-live.mjs [outDir]   (env BASE=https://gnk-asg.hr)
import fs from 'node:fs'
import path from 'node:path'

const BASE = (process.env.BASE || 'https://gnk-asg.hr').replace(/\/$/, '')
const OUT = process.argv[2] || 'reports'
const CONCURRENCY = Number(process.env.CONCURRENCY || 6)
const UA = 'AktualAudit/1.0 (+https://gnk-asg.hr/aktual/)'
fs.mkdirSync(OUT, { recursive: true })

const now = Date.now()
const iso = (ms) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : '')
const ageMin = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.round((now - ms) / 60000) : null)
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null)

async function pool(values, count, fn) {
  let i = 0
  const out = []
  await Promise.all(Array.from({ length: Math.min(count, values.length) }, async () => {
    while (i < values.length) { const j = i++; out[j] = await fn(values[j], j) }
  }))
  return out
}

async function get(url, { accept = '*/*', timeout = 25000, redirect = 'manual' } = {}) {
  const started = Date.now()
  try {
    const res = await fetch(url, { headers: { accept, 'user-agent': UA }, redirect, signal: AbortSignal.timeout(timeout) })
    const text = await res.text()
    const h = {}
    for (const [k, v] of res.headers) h[k] = v
    return { ok: res.ok, status: res.status, location: res.headers.get('location') || '', headers: h, text, ms: Date.now() - started }
  } catch (e) {
    return { ok: false, status: 0, location: '', headers: {}, text: '', error: String(e?.message || e).slice(0, 120), ms: Date.now() - started }
  }
}

async function getJson(url) {
  const r = await get(url, { accept: 'application/json' })
  if (!r.ok) return { http: r.status, error: r.error || 'http', data: null }
  try { return { http: r.status, data: JSON.parse(r.text) } } catch { return { http: r.status, error: 'invalid_json', data: null } }
}

const one = (re, html) => (html.match(re) || [])[1] || ''
const all = (re, html) => [...html.matchAll(re)].map((m) => m[1])
const tags = (re, html) => [...html.matchAll(re)].map((m) => m[0])
const attr = (tag, name) => (tag.match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"', 'i')) || [])[1] || ''

function pageSeo(html, headers) {
  const title = one(/<title[^>]*>([\s\S]*?)<\/title>/i, html).replace(/\s+/g, ' ').trim()
  const meta = (key) => {
    for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
      const tag = m[0]
      const k = attr(tag, 'name') || attr(tag, 'property')
      if (k.toLowerCase() === key.toLowerCase()) return attr(tag, 'content')
    }
    return ''
  }
  const links = tags(/<link\s[^>]*>/gi, html).map((t) => ({ rel: attr(t, 'rel').toLowerCase(), href: attr(t, 'href'), hreflang: attr(t, 'hreflang'), type: attr(t, 'type') }))
  const canonical = (links.find((l) => l.rel === 'canonical') || {}).href || ''
  const hreflang = links.filter((l) => l.rel === 'alternate' && l.hreflang).map((l) => l.hreflang + '=' + l.href)
  const jsonLdTypes = []
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (v) => {
        if (Array.isArray(v)) return v.forEach(walk)
        if (v && typeof v === 'object') { if (typeof v['@type'] === 'string') jsonLdTypes.push(v['@type']); Object.values(v).forEach(walk) }
      }
      walk(JSON.parse(m[1]))
    } catch { jsonLdTypes.push('(invalid)') }
  }
  const anchors = all(/<a\s[^>]*href="([^"]+)"/gi, html)
  const internal = anchors.filter((h) => h.startsWith('/') || h.startsWith(BASE)).length
  const external = anchors.length - internal
  const toAktual = anchors.filter((h) => h.startsWith('/aktual') || h.includes('/aktual/')).length
  // Server-rendered news = <article> elements, the patch marker, or at least three outbound links to
  // publishers (the static shell has none). Infrastructure and own-domain links do not count.
  const serverArticles = (html.match(/<article[\s>]/gi) || []).length
  const externalNewsAnchors = anchors.filter((h) => /^https?:\/\//i.test(h) && !/^https?:\/\/([^/]*\.)?(gnk-asg\.hr|zai-ai\.site|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com|googlesyndication\.com|cloudflare|unpkg\.com|jsdelivr\.net|schema\.org|w3\.org)([/:]|$)/i.test(h)).length
  // Since 12. 12. 2026. the Worker renders Aktual Media's own articles into the page (rail, class "am-own").
  const ownArticleAnchors = anchors.filter((h) => /^\/aktual\/(vijesti|komentari|analize|intervjui|kolumne|priopcenja)\//.test(h)).length
  const serverOwnRail = /class="am-own"/.test(html)
  return {
    title,
    description: meta('description'),
    keywords: meta('keywords'),
    newsKeywords: meta('news_keywords'),
    robots: meta('robots'),
    googlebot: meta('googlebot'),
    ogTitle: meta('og:title'),
    ogType: meta('og:type'),
    twitterCard: meta('twitter:card'),
    author: meta('author'),
    publisher: meta('publisher'),
    canonical,
    hreflang,
    jsonLdTypes: [...new Set(jsonLdTypes)],
    anchors: anchors.length,
    internalAnchors: internal,
    externalAnchors: external,
    anchorsToAktual: toAktual,
    bytes: html.length,
    xRobotsTag: headers['x-robots-tag'] || '',
    cacheControl: headers['cache-control'] || '',
    xAktualSource: headers['x-aktual-source'] || '',
    serverArticles,
    externalNewsAnchors,
    ownArticleAnchors,
    serverOwnRail,
    serverNews: /id="aktual-izvori"/.test(html) || serverArticles > 0 || externalNewsAnchors >= 3,
    rssLinks: links.filter((l) => l.rel === 'alternate' && /rss|atom/i.test(l.type || '') || /feed|rss/i.test(l.href)).map((l) => l.href).slice(0, 5),
  }
}

// Since 12. 12. 2026. /aktual/api/news mixes Aktual Media's own articles (sourceId 'aktual-media', relative
// links) into the external cards. They are counted separately: "items" stays the number of external cards
// in the requested language, "own" the number of own articles in the same response.
function newsSummary(r, slug) {
  if (!r.data) return { http: r.http, error: r.error || 'http' }
  const d = r.data
  const allItems = Array.isArray(d.items) ? d.items : []
  const isOwn = (x) => !!x && x.sourceId === 'aktual-media'
  const own = allItems.filter(isOwn)
  const items = allItems.filter((x) => !isOwn(x))
  const bySource = {}, byCategory = {}, byLang = {}, ownByLang = {}
  let withImage = 0
  for (const x of items) {
    bySource[x.sourceName || '(none)'] = (bySource[x.sourceName || '(none)'] || 0) + 1
    byCategory[x.category || '(none)'] = (byCategory[x.category || '(none)'] || 0) + 1
    byLang[x.language || '(none)'] = (byLang[x.language || '(none)'] || 0) + 1
    if (x.image) withImage++
  }
  for (const x of own) ownByLang[x.language || '(none)'] = (ownByLang[x.language || '(none)'] || 0) + 1
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8)
  return {
    http: r.http,
    items: items.length,
    own: own.length,
    ownEdition: own.filter((x) => x.country === slug).length,
    ownLanguages: top(ownByLang),
    lang: d.lang,
    stale: d.stale,
    sourcesConfigured: d.sourcesConfigured,
    sourcesOk: d.sourcesOk,
    lastRun: d.lastRun,
    lastSuccess: d.lastSuccess,
    newest: items[0]?.date || '',
    oldest: items.at(-1)?.date || '',
    withImage,
    withoutImage: items.length - withImage,
    externalLinks: items.filter((x) => /^https?:/.test(x.link || '')).length,
    googleRedirectLinks: items.filter((x) => /^https?:\/\/news\.google\.com\//.test(x.link || '')).length,
    topSources: top(bySource),
    categories: top(byCategory),
    languages: top(byLang),
  }
}

async function main() {
  const report = { base: BASE, startedAt: new Date(now).toISOString(), editions: [], root: {}, errors: [] }

  // 1. Editions from production itself.
  const izdanja = await getJson(BASE + '/aktual/izdanja.json')
  if (!izdanja.data) throw new Error('Cannot read /aktual/izdanja.json: ' + (izdanja.error || izdanja.http))
  const slugs = Object.keys(izdanja.data)
  report.editionCount = slugs.length

  // 2. Per-edition status, displayed news and page SEO.
  await pool(slugs, CONCURRENCY, async (slug) => {
    const e = izdanja.data[slug]
    const q = encodeURIComponent(slug)
    const [st, nl, ne, pg] = await Promise.all([
      getJson(BASE + '/aktual/api/sync/status/' + q),
      getJson(BASE + '/aktual/api/news?country=' + q + '&limit=300'),
      e.lang === 'en' ? Promise.resolve({ http: 0, data: null }) : getJson(BASE + '/aktual/api/news?country=' + q + '&lang=en&limit=300'),
      get(BASE + '/aktual/?country=' + q, { accept: 'text/html' }),
    ])
    const row = { slug, name: e.name, en: e.en, lang: e.lang, code: e.code }
    if (st.data) {
      const d = st.data
      const hist = Array.isArray(d.history) ? d.history : []
      const intervals = []
      for (let i = 1; i < hist.length; i++) intervals.push((hist[i][0] - hist[i - 1][0]) / 60000)
      const feeds = Array.isArray(d.feeds) ? d.feeds : []
      row.sync = {
        http: st.http,
        sourcesConfigured: d.sourcesConfigured,
        sourcesOk: d.sourcesOk,
        sourcesFetched: d.sourcesFetched,
        newsAllLanguages: d.news,
        lastRun: d.lastRun,
        lastSuccess: d.lastSuccess,
        lastRunAgeMin: ageMin(d.lastRun),
        lastSuccessAgeMin: ageMin(d.lastSuccess),
        historyRuns: hist.length,
        cadenceMedianMin: median(intervals),
        cadenceMaxMin: intervals.length ? Math.round(Math.max(...intervals)) : null,
        runsLastHour: hist.filter((h) => now - h[0] <= 3600000).length,
        feedsOk: feeds.filter((f) => f.ok).length,
        feedsSkipped: feeds.filter((f) => f.skipped).length,
        feedsFailed: feeds.filter((f) => !f.ok && !f.skipped).map((f) => ({
          name: f.name, url: f.url, http: f.http, error: f.error, failures: f.failures,
          lastSuccessAgeMin: ageMin(f.lastSuccess), entries: f.entries || 0, linkOnly: !!f.linkOnly, match: f.match || '',
          sourceCountry: f.sourceCountry || '', regionalFallback: !!f.regionalFallback,
        })),
        feedsWorking: feeds.filter((f) => f.ok).map((f) => ({ name: f.name, url: f.url, entries: f.entries || 0, language: f.language, linkOnly: !!f.linkOnly, sourceCountry: f.sourceCountry || '' })),
        googleFallbacks: feeds.filter((f) => /news\.google\.com/.test(f.url || '')).map((f) => ({ url: f.url, ok: !!f.ok, skipped: !!f.skipped, http: f.http || 0, error: f.error || '', failures: f.failures ?? null, entries: f.entries || 0, match: f.match || '', lastSuccessAgeMin: ageMin(f.lastSuccess) })),
      }
    } else row.sync = { http: st.http, error: st.error || 'http' }
    row.local = newsSummary(nl, slug)
    row.english = e.lang === 'en' ? null : newsSummary(ne, slug)
    if (pg.status === 200) row.page = { http: 200, ...pageSeo(pg.text, pg.headers) }
    else row.page = { http: pg.status, error: pg.error || '', location: pg.location }
    report.editions.push(row)
  })
  report.editions.sort((a, b) => a.slug.localeCompare(b.slug))

  // 3. Root and Aktual SEO files.
  const files = [
    '/robots.txt', '/sitemap-index.xml', '/sitemap.xml', '/aktual/robots.txt', '/aktual/sitemap.xml',
    '/aktual/news-sitemap.xml', '/aktual/image-sitemap.xml', '/aktual/api/health', '/aktual/api/stats',
    '/aktual/api/rss/central', '/gnk-aktual/novosti/sitemap-world-editions.xml',
  ]
  const rawRoot = {}
  for (const f of files) {
    const r = await get(BASE + f, { accept: f.endsWith('.xml') ? 'application/xml' : '*/*' })
    const item = { path: f, http: r.status, bytes: r.text.length, contentType: r.headers['content-type'] || '', cacheControl: r.headers['cache-control'] || '', location: r.location, error: r.error || '' }
    rawRoot[f] = r.text
    if (f === '/aktual/api/rss/central') {
      // Demo items of the Z.AI build carry links such as https://www.24ur.com#item-0.
      item.items = (r.text.match(/<item>/g) || []).length
      item.demoItems = (r.text.match(/#item-\d+/g) || []).length
      item.demoTitles = [...new Set(all(/<item>\s*<title>([^<]*)<\/title>/g, r.text).filter((t) => /#item-|fallback/i.test(t) || /: /.test(t)))].slice(0, 8)
    }
    if (f === '/robots.txt' || f === '/aktual/robots.txt') {
      item.sitemaps = all(/^Sitemap:\s*(\S+)/gim, r.text)
      item.disallow = all(/^Disallow:\s*(\S+)/gim, r.text)
      item.allow = all(/^Allow:\s*(\S+)/gim, r.text)
      item.userAgents = [...new Set(all(/^User-agent:\s*(\S+)/gim, r.text))]
      item.mentionsAktual = (r.text.match(/aktual/g) || []).length
    }
    if (f.endsWith('.xml')) {
      item.urls = (r.text.match(/<loc>/g) || []).length
      item.sitemaps = all(/<loc>([^<]+)<\/loc>/g, r.text).slice(0, 400)
      item.lastmods = (r.text.match(/<lastmod>([^<]+)<\/lastmod>/g) || []).length
      item.mentionsAktual = (r.text.match(/aktual/g) || []).length
      item.countryUrls = (r.text.match(/\?country=/g) || []).length
      item.hasNewsNamespace = /news\.google\.com\/schemas\/sitemap-news/.test(r.text)
    }
    if (f.endsWith('.json') || f.startsWith('/aktual/api/')) { try { item.json = JSON.parse(r.text) } catch { item.json = null } }
    report.root[f] = item
  }

  // 4. Key pages (Aktual + portal) with SEO extraction.
  const pages = [
    '/aktual/', '/aktual/nermin-sefic', '/aktual/gnk-asg', '/aktual/gnk-dinamo', '/aktual/radioaktual', '/aktual/arhiva/',
    '/aktual/nermin-sefic-fotografije/', '/aktual/sport', '/aktual/politika', '/aktual/svijet', '/aktual/trending', '/aktual/portal', '/aktual/mreza', '/aktual/izvori-uzivo/?country=antigva',
    '/', '/en/', '/gnk-aktual/', '/aktual-media/', '/en/aktual-media/', '/radio/', '/en/radio/', '/nermin-sefic/', '/en/nermin-sefic/',
    '/izdanja/', '/kanal/', '/objave/', '/en/publications/', '/analize/', '/en/analyses/', '/komentari/', '/en/commentary/', '/gnk-aktual/novosti/',
  ]
  report.pages = []
  for (const p of pages) {
    const r = await get(BASE + p, { accept: 'text/html' })
    const row = { path: p, http: r.status, location: r.location, error: r.error || '' }
    if (r.status === 200) Object.assign(row, pageSeo(r.text, r.headers))
    report.pages.push(row)
  }

  // 4b. Novosti package (separate Worker): public directory, sitemap and the Guatemala pilot precondition.
  {
    const dec = (k) => { try { return decodeURIComponent(k) } catch { return k } }
    const dir = await get(BASE + '/gnk-aktual/novosti/world-live/povezana-izdanja/', { accept: 'text/html' })
    // Profile slugs may be percent-encoded (for example mar%C5%A1alovi); the root feed has no slug.
    const profiles = [...new Set(all(/\/gnk-aktual\/novosti\/world-live\/urednistvo\/([A-Za-z0-9%._-]+)\/?/g, dir.text).map(dec))].sort()
    const feedKeys = [...new Set(all(/\/gnk-aktual\/novosti\/(?:([A-Za-z0-9%._-]+)\/)?feed\.xml/g, dir.text).map((k) => (k ? dec(k) : 'hrvatska')))].sort()
    const sitemap = report.root['/gnk-aktual/novosti/sitemap-world-editions.xml'] || {}
    const parsedLocs = (sitemap.sitemaps || []).map((u) => { const m = u.match(/\/gnk-aktual\/novosti\/?(?:([A-Za-z0-9%._-]+)\/?)?$/); return m ? dec(m[1] || 'hrvatska') : null })
    const sitemapKeys = [...new Set(parsedLocs.filter(Boolean))].sort()
    const [gt, gtFeed, gtProfile] = await Promise.all([
      get(BASE + '/gnk-aktual/novosti/gvatemala/', { accept: 'text/html' }),
      get(BASE + '/gnk-aktual/novosti/gvatemala/feed.xml', { accept: 'application/xml' }),
      get(BASE + '/gnk-aktual/novosti/world-live/urednistvo/gvatemala/', { accept: 'text/html' }),
    ])
    const onlyInDirectory = feedKeys.filter((k) => !sitemapKeys.includes(k))
    const onlyInSitemap = sitemapKeys.filter((k) => !feedKeys.includes(k))
    report.novosti = {
      directory: {
        http: dir.status, bytes: dir.text.length, profiles: profiles.length, withOwnFeed: feedKeys.length,
        claimedProfiles: Number(one(/(\d+)\s*javni profil/i, dir.text)) || null,
        claimedWithFeed: Number(one(/(\d+)(?:\s*<[^>]+>)*\s*izdanja s vlastitim objavama/i, dir.text)) || null,
        rows: (dir.text.match(/<li data-wb-row/g) || []).length,
        activeRows: (dir.text.match(/data-wb-active="true"/g) || []).length,
        state: one(/Stanje:[\s\S]{0,80}?(\d{1,2}\.\d{1,2}\.\d{4}\.[^<\n]*)/, dir.text).trim(),
      },
      sitemap: { http: sitemap.http, urls: sitemap.urls || 0, uniqueEditions: sitemapKeys.length, unparsed: parsedLocs.filter((k) => k === null).length },
      activeKeys: feedKeys,
      sitemapKeys,
      profilesWithoutFeed: profiles.filter((k) => !feedKeys.includes(k)),
      feedsWithoutProfile: feedKeys.filter((k) => !profiles.includes(k)),
      onlyInDirectory,
      onlyInSitemap,
      gvatemala: { http: gt.status, feedHttp: gtFeed.status, profileHttp: gtProfile.status, inDirectory: profiles.includes('gvatemala'), inSitemap: sitemapKeys.includes('gvatemala') },
      setsEqual: onlyInDirectory.length === 0 && onlyInSitemap.length === 0,
    }
    fs.writeFileSync(path.join(OUT, 'novosti-directory.html'), dir.text)
    fs.writeFileSync(path.join(OUT, 'novosti-sitemap.xml'), rawRoot['/gnk-aktual/novosti/sitemap-world-editions.xml'] || '')
  }

  // 5. Derived summary.
  const ed = report.editions
  const band = (n) => (n === 0 ? '0' : n < 100 ? '1-99' : n < 400 ? '100-399' : '400+')
  const localItems = (r) => (r.local && Number.isFinite(r.local.items) ? r.local.items : -1)
  const aktualSitemap = new Set(report.root['/aktual/sitemap.xml']?.sitemaps || [])
  const centralRss = report.root['/aktual/api/rss/central'] || null
  const summary = {
    finishedAt: new Date().toISOString(),
    editions: ed.length,
    statusAvailable: ed.filter((r) => r.sync && Number.isFinite(r.sync.sourcesConfigured)).length,
    bandsByDisplayedItems: {},
    emptyDisplayed: ed.filter((r) => localItems(r) === 0).map((r) => r.slug),
    emptyAnyLanguage: ed.filter((r) => r.sync && r.sync.newsAllLanguages === 0).map((r) => r.slug),
    apiErrors: ed.filter((r) => localItems(r) < 0).map((r) => r.slug),
    staleDisplayed: ed.filter((r) => r.local && r.local.stale).map((r) => r.slug),
    pageNot200: ed.filter((r) => r.page.http !== 200).map((r) => r.slug + ':' + r.page.http),
    pageCanonicalMissing: ed.filter((r) => r.page.http === 200 && !r.page.canonical).map((r) => r.slug),
    pageCanonicalWrongHost: ed.filter((r) => r.page.http === 200 && r.page.canonical && !r.page.canonical.startsWith(BASE)).map((r) => r.slug + ' -> ' + r.page.canonical),
    pageNoindex: ed.filter((r) => r.page.http === 200 && /noindex/i.test(r.page.robots + ' ' + r.page.xRobotsTag)).map((r) => r.slug),
    pageServerNews: ed.filter((r) => r.page.http === 200 && r.page.serverNews).length,
    pageServerOwnRail: ed.filter((r) => r.page.http === 200 && r.page.serverOwnRail).length,
    ownItemsLocalTotal: ed.reduce((a, r) => a + (r.local?.own || 0), 0),
    editionsWithOwnItems: ed.filter((r) => (r.local?.own || 0) > 0).length,
    editionsWithOwnEditionItems: ed.filter((r) => (r.local?.ownEdition || 0) > 0).length,
    emptyDisplayedButOwn: ed.filter((r) => localItems(r) === 0 && (r.local?.own || 0) > 0).map((r) => r.slug),
    lastRunAgeMin: { min: Math.min(...ed.map((r) => r.sync?.lastRunAgeMin ?? Infinity)), median: median(ed.map((r) => r.sync?.lastRunAgeMin).filter(Number.isFinite)), max: Math.max(...ed.map((r) => r.sync?.lastRunAgeMin ?? -1)) },
    lastRunOlderThan6Min: ed.filter((r) => Number.isFinite(r.sync?.lastRunAgeMin) && r.sync.lastRunAgeMin > 6).map((r) => r.slug + ':' + r.sync.lastRunAgeMin),
    lastRunOlderThan15Min: ed.filter((r) => Number.isFinite(r.sync?.lastRunAgeMin) && r.sync.lastRunAgeMin > 15).map((r) => r.slug + ':' + r.sync.lastRunAgeMin),
    cadenceMedianMin: median(ed.map((r) => r.sync?.cadenceMedianMin).filter(Number.isFinite)),
    runsLastHourMin: Math.min(...ed.map((r) => r.sync?.runsLastHour ?? -1)),
    runsLastHourMedian: median(ed.map((r) => r.sync?.runsLastHour).filter(Number.isFinite)),
    sourcesConfiguredTotal: ed.reduce((a, r) => a + (r.sync?.sourcesConfigured || 0), 0),
    sourcesOkTotal: ed.reduce((a, r) => a + (r.sync?.sourcesOk || 0), 0),
    googleFallbacksTotal: ed.reduce((a, r) => a + (r.sync?.googleFallbacks?.length || 0), 0),
    googleFallbacksOk: ed.reduce((a, r) => a + (r.sync?.googleFallbacks?.filter((g) => g.ok).length || 0), 0),
    googleFallbackHttp: ed.flatMap((r) => r.sync?.googleFallbacks || []).reduce((a, g) => { const k = g.ok ? 'ok' : String(g.http || g.error || '?'); a[k] = (a[k] || 0) + 1; return a }, {}),
    editionsOnlyEnglish: ed.filter((r) => r.lang !== 'en' && localItems(r) === 0 && Number.isFinite(r.english?.items) && r.english.items > 0).map((r) => r.slug),
    staleWithLocalItems: ed.filter((r) => r.local?.stale && localItems(r) > 0).length,
    editionsInAktualSitemap: ed.filter((r) => r.page?.canonical && aktualSitemap.has(r.page.canonical)).length,
    aktualSitemapCountryUrls: report.root['/aktual/sitemap.xml']?.countryUrls ?? null,
    editionsDeclaringCentralRss: ed.filter((r) => (r.page?.rssLinks || []).some((l) => l.includes('api/rss/central'))).length,
    centralRss: centralRss && { http: centralRss.http, items: centralRss.items ?? null, demoItems: centralRss.demoItems ?? null },
    rootSitemapIndexHasAktual: (report.root['/sitemap-index.xml']?.sitemaps || []).some((s) => s.includes('/aktual/')),
    rootRobotsHasAktualSitemap: (report.root['/robots.txt']?.sitemaps || []).some((s) => s.includes('/aktual/')),
    novosti: report.novosti && {
      directory: report.novosti.directory, sitemap: report.novosti.sitemap, setsEqual: report.novosti.setsEqual, gvatemala: report.novosti.gvatemala,
      profilesWithoutFeed: report.novosti.profilesWithoutFeed.length, feedsWithoutProfile: report.novosti.feedsWithoutProfile,
      onlyInDirectory: report.novosti.onlyInDirectory, onlyInSitemap: report.novosti.onlyInSitemap,
    },
  }
  for (const r of ed) { const b = band(Math.max(0, localItems(r))); summary.bandsByDisplayedItems[b] = (summary.bandsByDisplayedItems[b] || 0) + 1 }
  report.summary = summary

  fs.writeFileSync(path.join(OUT, 'live-editions.json'), JSON.stringify(report, null, 1))
  const cols = ['slug', 'name', 'en', 'lang', 'code', 'sourcesConfigured', 'sourcesOk', 'newsAllLanguages', 'displayedLocal', 'displayedEnglish', 'ownLocal', 'ownEditionLocal', 'ownEnglish', 'stale', 'lastRun', 'lastRunAgeMin', 'lastSuccess', 'lastSuccessAgeMin', 'cadenceMedianMin', 'runsLastHour', 'feedsFailed', 'feedsOk', 'feedsSkipped', 'googleFallbacks', 'googleOk', 'googleHttp', 'pageHttp', 'canonical', 'pageRobots', 'pageTitle', 'serverNews', 'externalNewsAnchors', 'serverOwnRail', 'ownArticleAnchors', 'centralRssLink']
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s }
  const lines = [cols.join(',')]
  for (const r of ed) {
    lines.push([
      r.slug, r.name, r.en, r.lang, r.code, r.sync?.sourcesConfigured, r.sync?.sourcesOk, r.sync?.newsAllLanguages,
      r.local?.items, r.english?.items, r.local?.own, r.local?.ownEdition, r.english?.own, r.local?.stale, iso(r.sync?.lastRun), r.sync?.lastRunAgeMin, iso(r.sync?.lastSuccess), r.sync?.lastSuccessAgeMin,
      r.sync?.cadenceMedianMin, r.sync?.runsLastHour, (r.sync?.feedsFailed || []).map((f) => f.name + ' [' + (f.error || f.http) + ']').join('; '),
      r.sync?.feedsOk, r.sync?.feedsSkipped, r.sync?.googleFallbacks?.length, r.sync?.googleFallbacks?.filter((g) => g.ok).length,
      (r.sync?.googleFallbacks || []).filter((g) => !g.ok).map((g) => g.http || g.error || '?').join(';'),
      r.page?.http, r.page?.canonical, r.page?.robots, r.page?.title, r.page?.serverNews, r.page?.externalNewsAnchors, r.page?.serverOwnRail, r.page?.ownArticleAnchors,
      (r.page?.rssLinks || []).some((l) => l.includes('api/rss/central')),
    ].map(esc).join(','))
  }
  fs.writeFileSync(path.join(OUT, 'live-editions.csv'), lines.join('\n') + '\n')
  fs.writeFileSync(path.join(OUT, 'live-summary.json'), JSON.stringify(summary, null, 1))
  console.log(JSON.stringify(summary, null, 1))
}

main().then(() => process.exit(0)).catch((e) => { console.error('AUDIT FAILED', e); process.exit(1) })

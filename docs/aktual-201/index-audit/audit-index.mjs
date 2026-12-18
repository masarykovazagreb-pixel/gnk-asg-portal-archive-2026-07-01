#!/usr/bin/env node
// Indeksabilnost: gnk-asg.hr (robots, sitemapi, uzorak stranica, usporedba s mainom, kopije)
// i javna GitHub Pages stranica kolumne-nermina-sefica.
// Samo čitanje, bez tajni. Upotreba: node audit-index.mjs [outDir]
//   BASE=https://gnk-asg.hr  PAGES=https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica
//   CONCURRENCY=8  SAMPLE=120  MAIN=1 (0 preskače usporedbu s mainom)
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'

const BASE = (process.env.BASE || 'https://gnk-asg.hr').replace(/\/$/, '')
const PAGES = (process.env.PAGES || 'https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica').replace(/\/$/, '')
const REPO = process.env.REPO || 'masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01'
const OUT = process.argv[2] || 'reports'
const CONCURRENCY = Number(process.env.CONCURRENCY || 8)
const SAMPLE = Number(process.env.SAMPLE || 120)
const USE_MAIN = process.env.MAIN !== '0'
const UA = 'AktualAudit/1.0 (+https://gnk-asg.hr/aktual/)'
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const HOSTS = (process.env.HOSTS !== undefined
  ? process.env.HOSTS.split(',')
  : [
    'www.gnk-asg.hr', 'operator.gnk-asg.hr', 'gnk-asg-arhiva.pages.dev', 'gnk-asg-dnevnik.pages.dev',
    'gnk-asg-tjednik.pages.dev', 'aktual-media.pages.dev', 'j1hex9qg03f0-d.space-z.ai',
    'aktual-media-gnk-asg-nlcc.zai-ai.site', 'aktual-media-world201-staging.vercel.app',
  ]).map((s) => s.trim()).filter(Boolean)
fs.mkdirSync(OUT, { recursive: true })
const started = Date.now()

const decodeEnt = (s) => s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, e) => {
  if (e[0] === '#') {
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
    return Number.isFinite(n) ? String.fromCodePoint(n) : m
  }
  return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[e] || m
})
const clean = (s) => decodeEnt(String(s || '').replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '').trim())
const one = (re, s) => (s.match(re) || [])[1] || ''
const all = (re, s) => [...s.matchAll(re)].map((m) => m[1])
const attr = (tag, name) => (tag.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i')) || [])[1] || ''
const q = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
const csv = (file, header, rows) => fs.writeFileSync(`${OUT}/${file}`, [header.join(','), ...rows.map((r) => r.map(q).join(','))].join('\n') + '\n')
const norm = (u) => { try { const x = new URL(u); return x.protocol + '//' + x.host.toLowerCase() + x.pathname + x.search } catch { return String(u || '') } }
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0)
const short = (u, n = 90) => (u.length > n ? u.slice(0, n - 1) + '…' : u)
const sampleList = (arr, n = 12) => arr.slice(0, n)

async function pool(values, count, fn) {
  let i = 0
  const out = []
  await Promise.all(Array.from({ length: Math.min(count, values.length) }, async () => {
    while (i < values.length) { const j = i++; out[j] = await fn(values[j], j) }
  }))
  return out
}

async function get(url, { ua = UA, accept = '*/*', timeout = 25000, redirect = 'manual' } = {}) {
  const t0 = Date.now()
  try {
    const res = await fetch(url, { headers: { accept, 'user-agent': ua }, redirect, signal: AbortSignal.timeout(timeout) })
    const text = await res.text()
    const headers = {}
    for (const [k, v] of res.headers) headers[k] = v
    return { status: res.status, location: res.headers.get('location') || '', headers, text, ms: Date.now() - t0, error: '' }
  } catch (e) {
    return { status: 0, location: '', headers: {}, text: '', ms: Date.now() - t0, error: String(e?.message || e).slice(0, 120) }
  }
}

async function getRetry(url, opts) {
  let r = await get(url, opts)
  if (r.status === 0 || r.status >= 500) { await new Promise((res) => setTimeout(res, 1500)); r = await get(url, opts) }
  return r
}

// ---------- robots.txt ----------
function parseRobots(text) {
  const sitemaps = []
  const groups = {}
  let current = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim()
    if (!line) continue
    const m = line.match(/^([a-zA-Z-]+)\s*:\s*(.*)$/)
    if (!m) continue
    const key = m[1].toLowerCase()
    const val = m[2].trim()
    if (key === 'sitemap') sitemaps.push(val)
    else if (key === 'user-agent') { current = [val.toLowerCase()]; groups[current[0]] = groups[current[0]] || { allow: [], disallow: [], signal: [] } }
    else if (key === 'allow' || key === 'disallow' || key === 'content-signal') {
      for (const ua of current) groups[ua][key === 'content-signal' ? 'signal' : key].push(val)
    }
  }
  return { sitemaps, groups }
}

// ---------- sitemaps ----------
function parseUrlSet(xml) {
  const rows = []
  for (const m of xml.matchAll(/<url\b[\s\S]*?<\/url>/g)) {
    const block = m[0]
    const loc = clean(one(/<loc>([\s\S]*?)<\/loc>/, block))
    if (!loc) continue
    rows.push({
      loc,
      lastmod: clean(one(/<lastmod>([^<]*)<\/lastmod>/, block)),
      image: /<image:image\b/.test(block),
      news: /<news:news\b/.test(block),
    })
  }
  return rows
}
function parseSitemapIndex(xml) {
  return [...xml.matchAll(/<sitemap\b[\s\S]*?<\/sitemap>/g)].map((m) => ({
    loc: clean(one(/<loc>([\s\S]*?)<\/loc>/, m[0])),
    lastmod: clean(one(/<lastmod>([^<]*)<\/lastmod>/, m[0])),
  })).filter((r) => r.loc)
}
const isSitemapIndex = (xml) => /<sitemapindex\b/i.test(xml)
const looksXml = (text) => /<(urlset|sitemapindex)\b/i.test(text)

// ---------- HTML ----------
function parsePage(html) {
  const headEnd = html.search(/<\/head>/i)
  const head = headEnd > 0 ? html.slice(0, headEnd + 7) : html.slice(0, 200000)
  const metas = [...head.matchAll(/<meta\s[^>]*>/gi)].map((m) => m[0])
  const meta = (key) => {
    for (const t of metas) {
      const k = attr(t, 'name') || attr(t, 'property')
      if (k.toLowerCase() === key) return attr(t, 'content')
    }
    return ''
  }
  const links = [...head.matchAll(/<link\s[^>]*>/gi)].map((m) => m[0])
  const canonicalTag = links.find((t) => /(^|\s)rel\s*=\s*["']?canonical\b/i.test(t)) || ''
  const title = decodeEnt(one(/<title[^>]*>([\s\S]*?)<\/title>/i, head)).replace(/\s+/g, ' ').trim()
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return {
    title,
    description: meta('description'),
    robots: [meta('robots'), meta('googlebot')].filter(Boolean).join(' | '),
    canonical: canonicalTag ? decodeEnt(attr(canonicalTag, 'href')) : '',
    lang: one(/<html[^>]*\slang\s*=\s*["']([^"']*)["']/i, html),
    hreflang: (head.match(/hreflang\s*=/gi) || []).length,
    jsonld: (html.match(/application\/ld\+json/gi) || []).length,
    ogTitle: meta('og:title'),
    verification: meta('google-site-verification'),
    textLen: text.length,
  }
}

async function crawl(url) {
  const r = await getRetry(url)
  const row = {
    url, status: r.status, location: r.location, ms: r.ms, bytes: r.text.length, error: r.error,
    contentType: r.headers['content-type'] || '', xrobots: r.headers['x-robots-tag'] || '',
    title: '', description: '', robots: '', canonical: '', lang: '', hreflang: 0, jsonld: 0, ogTitle: '', textLen: 0,
  }
  if (r.status === 200 && r.text && (/(html|xml)/i.test(row.contentType) || /^\s*<(!doctype|html)/i.test(r.text))) {
    Object.assign(row, parsePage(r.text))
  }
  const flags = []
  const robotsAll = (row.xrobots + ' ' + row.robots).toLowerCase()
  if (/noindex/.test(robotsAll)) flags.push('noindex')
  if (row.status === 200) {
    if (row.canonical && norm(row.canonical) !== norm(url)) flags.push('canonical_other')
    if (!row.canonical) flags.push('no_canonical')
    if (!row.title) flags.push('no_title')
    if (!row.description) flags.push('no_desc')
    if (row.textLen && row.textLen < 400) flags.push('thin')
  } else if (row.status >= 300 && row.status < 400) flags.push('redirect')
  else if (row.status === 0) flags.push('network')
  else flags.push('http_' + row.status)
  row.flags = flags
  return row
}

// ---------- main ----------
async function main() {
  const summary = { base: BASE, pages: PAGES, started: new Date(started).toISOString() }

  // 1. robots.txt
  const rb = await get(`${BASE}/robots.txt`, { accept: 'text/plain' })
  const robots = rb.status === 200 ? parseRobots(rb.text) : { sitemaps: [], groups: {} }
  const gStar = robots.groups['*'] || { allow: [], disallow: [], signal: [] }
  const gBot = robots.groups.googlebot || null
  summary.robots = {
    status: rb.status,
    sitemaps: robots.sitemaps,
    starDisallow: gStar.disallow,
    starAllow: gStar.allow,
    signal: gStar.signal,
    googlebotGroup: gBot,
    blocksAll: gStar.disallow.some((d) => d === '/'),
  }

  // 2. sitemaps
  const sitemapRows = []
  const allUrls = new Map() // norm -> { loc, sitemaps: [] }
  const seenSitemaps = new Set()
  async function readSitemap(url, depth = 0) {
    if (seenSitemaps.has(url) || depth > 2) return
    seenSitemaps.add(url)
    const r = await getRetry(url, { accept: 'application/xml,text/xml,*/*' })
    const row = { url, status: r.status, ms: r.ms, bytes: r.text.length, type: '', urls: 0, lastmod: 0, minLastmod: '', maxLastmod: '', images: 0, news: 0, otherHost: 0, error: r.error }
    if (r.status !== 200 || !looksXml(r.text)) {
      row.type = r.status === 200 ? 'invalid' : 'http_' + r.status
      row.error = row.error || (r.status === 200 ? 'nije urlset/sitemapindex' : '')
      sitemapRows.push(row)
      return
    }
    if (isSitemapIndex(r.text)) {
      row.type = 'index'
      const kids = parseSitemapIndex(r.text)
      row.urls = kids.length
      sitemapRows.push(row)
      for (const k of kids) await readSitemap(k.loc, depth + 1)
      return
    }
    const rows = parseUrlSet(r.text)
    row.urls = rows.length
    const dates = rows.map((x) => x.lastmod).filter(Boolean).sort()
    row.lastmod = dates.length
    row.minLastmod = dates[0] || ''
    row.maxLastmod = dates[dates.length - 1] || ''
    row.images = rows.filter((x) => x.image).length
    row.news = rows.filter((x) => x.news).length
    row.type = row.images && row.images === rows.length ? 'image' : row.news && row.news === rows.length ? 'news' : 'page'
    row.otherHost = rows.filter((x) => { try { return new URL(x.loc).host.toLowerCase() !== new URL(BASE).host } catch { return true } }).length
    sitemapRows.push(row)
    if (row.type === 'page') {
      for (const x of rows) {
        const key = norm(x.loc)
        const e = allUrls.get(key) || { loc: x.loc, sitemaps: [] }
        e.sitemaps.push(url)
        allUrls.set(key, e)
      }
    }
  }
  const idx = await getRetry(`${BASE}/sitemap-index.xml`, { accept: 'application/xml,text/xml,*/*' })
  if (idx.status === 200 && looksXml(idx.text)) {
    seenSitemaps.add(`${BASE}/sitemap-index.xml`)
    for (const k of parseSitemapIndex(idx.text)) await readSitemap(k.loc)
  } else {
    await readSitemap(`${BASE}/sitemap.xml`)
  }
  const rootRow = sitemapRows.find((r) => r.url === `${BASE}/sitemap.xml`) || null
  const rootSet = new Set()
  if (rootRow && rootRow.status === 200) {
    const r = await get(`${BASE}/sitemap.xml`, { accept: 'application/xml' })
    for (const x of parseUrlSet(r.text)) rootSet.add(norm(x.loc))
  }
  summary.sitemaps = {
    count: sitemapRows.length,
    errors: sitemapRows.filter((r) => r.type.startsWith('http_') || r.type === 'invalid').length,
    pageSitemaps: sitemapRows.filter((r) => r.type === 'page').length,
    totalPageUrls: allUrls.size,
    duplicatesAcrossSitemaps: [...allUrls.values()].filter((e) => e.sitemaps.length > 1).length,
    rootUrls: rootSet.size,
    listedInRobots: robots.sitemaps.length,
    listedButMissing: robots.sitemaps.filter((s) => !seenSitemaps.has(s)),
  }

  // 3. crawl sample
  const bySitemap = new Map()
  for (const e of allUrls.values()) for (const s of e.sitemaps) { if (!bySitemap.has(s)) bySitemap.set(s, []); bySitemap.get(s).push(e.loc) }
  const targets = []
  for (const [s, list] of bySitemap) {
    const sorted = [...list].sort()
    let pick = sorted
    if (sorted.length > SAMPLE) {
      pick = []
      const step = sorted.length / SAMPLE
      for (let i = 0; i < SAMPLE; i++) pick.push(sorted[Math.floor(i * step)])
    }
    for (const u of pick) targets.push({ url: u, sitemap: s })
  }
  const uniq = new Map()
  for (const t of targets) if (!uniq.has(t.url)) uniq.set(t.url, t)
  const crawlList = [...uniq.values()]
  console.error(`crawl: ${crawlList.length} URL-ova (od ${allUrls.size} u ${summary.sitemaps.pageSitemaps} page sitemapa), concurrency ${CONCURRENCY}`)
  let done = 0
  const crawled = await pool(crawlList, CONCURRENCY, async (t) => {
    const row = await crawl(t.url)
    row.sitemap = t.sitemap
    if (++done % 500 === 0) console.error(`  ${done}/${crawlList.length}`)
    return row
  })
  const flagCount = (f) => crawled.filter((r) => r.flags.includes(f)).length
  const withFlag = (f) => crawled.filter((r) => r.flags.includes(f))
  const statusGroups = {}
  for (const r of crawled) { const k = r.status >= 300 && r.status < 400 ? String(r.status) : r.status === 0 ? 'mreža' : String(r.status); statusGroups[k] = (statusGroups[k] || 0) + 1 }
  summary.crawl = {
    crawled: crawled.length,
    total: allUrls.size,
    status: statusGroups,
    ok: crawled.filter((r) => r.status === 200).length,
    noindex: flagCount('noindex'),
    canonicalOther: flagCount('canonical_other'),
    noCanonical: flagCount('no_canonical'),
    noTitle: flagCount('no_title'),
    noDesc: flagCount('no_desc'),
    thin: flagCount('thin'),
    redirects: flagCount('redirect'),
    errors: crawled.filter((r) => r.status === 0 || r.status >= 400).length,
  }

  // 4. comparison with main
  let mainInfo = null
  if (USE_MAIN) {
    try {
      const raw = (p) => execFileSync('gh', ['api', `repos/${REPO}/contents/${p}?ref=main`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      const mainRoot = parseUrlSet(raw('apps/portal/sitemap.xml')).map((x) => x.loc)
      const mainIzdanja = parseUrlSet(raw('apps/portal/izdanja/sitemap.xml'))
      const mainSet = new Set(mainRoot.map(norm))
      const mainOnly = mainRoot.filter((u) => !allUrls.has(norm(u)) && !rootSet.has(norm(u)))
      const liveOnly = [...rootSet].filter((u) => !mainSet.has(u))
      const mainOnlyRows = await pool(mainOnly.slice(0, 400), CONCURRENCY, (u) => crawl(u))
      const liveIzdanja = await get(`${BASE}/izdanja/sitemap.xml`, { accept: 'application/xml' })
      const liveIzdanjaRows = liveIzdanja.status === 200 ? parseUrlSet(liveIzdanja.text) : []
      mainInfo = {
        mainRoot: mainRoot.length,
        mainIzdanja: mainIzdanja.length,
        mainIzdanjaLastmod: mainIzdanja.filter((x) => x.lastmod).length,
        mainIzdanjaEnRadio: mainIzdanja.some((x) => norm(x.loc) === norm(`${BASE}/en/radio/`)),
        liveIzdanja: liveIzdanjaRows.length,
        liveIzdanjaLastmod: liveIzdanjaRows.filter((x) => x.lastmod).length,
        liveIzdanjaEnRadio: liveIzdanjaRows.some((x) => norm(x.loc) === norm(`${BASE}/en/radio/`)),
        mainOnly: mainOnly.length,
        mainOnlyLive: mainOnlyRows.filter((r) => r.status === 200).length,
        mainOnlyIndexable: mainOnlyRows.filter((r) => r.status === 200 && !r.flags.includes('noindex')).length,
        mainOnlyNotLive: mainOnlyRows.filter((r) => r.status !== 200).length,
        liveOnly: liveOnly.length,
      }
      csv('index-main-only.csv', ['url', 'status', 'location', 'x_robots_tag', 'meta_robots', 'canonical', 'title', 'flags'], mainOnlyRows.map((r) => [r.url, r.status, r.location, r.xrobots, r.robots, r.canonical, r.title, r.flags.join(' ')]))
      mainInfo.mainOnlyRows = mainOnlyRows
      mainInfo.liveOnlyList = liveOnly
    } catch (e) {
      mainInfo = { error: String(e?.message || e).slice(0, 300) }
    }
  }
  summary.main = mainInfo ? { ...mainInfo, mainOnlyRows: undefined, liveOnlyList: undefined } : null

  // 5. duplicate hosts
  const hostRows = []
  for (const h of HOSTS) {
    const r = await getRetry(`https://${h}/`)
    const row = { host: h, status: r.status, location: r.location, xrobots: r.headers['x-robots-tag'] || '', robots: '', canonical: '', title: '', robotsTxt: '', disallowAll: false, error: r.error }
    if (r.status === 200 && r.text) {
      const p = parsePage(r.text)
      row.robots = p.robots; row.canonical = p.canonical; row.title = p.title
    }
    const rt = await get(`https://${h}/robots.txt`, { accept: 'text/plain' })
    row.robotsTxt = rt.status
    if (rt.status === 200) {
      const pr = parseRobots(rt.text)
      const g = pr.groups['*'] || { disallow: [] }
      row.disallowAll = g.disallow.some((d) => d === '/')
    }
    row.indexable = row.status === 200 && !/noindex/i.test(row.xrobots + ' ' + row.robots) && !row.disallowAll
    hostRows.push(row)
  }
  summary.hosts = { checked: hostRows.length, indexable: hostRows.filter((r) => r.indexable).map((r) => r.host) }

  // 6. Google verification + headers of the home page + Googlebot UA
  const ver = await get(`${BASE}/google3f31d1251c985c15.html`, { accept: 'text/html' })
  const home = await get(`${BASE}/`)
  const homePage = home.status === 200 ? parsePage(home.text) : null
  const pick = ['cache-control', 'x-robots-tag', 'cf-cache-status', 'server', 'x-gnk-deploy-revision', 'x-gnk-active-entrypoint', 'x-gnk-base-runtime', 'content-type']
  const homeHeaders = {}
  for (const k of pick) if (home.headers[k] !== undefined) homeHeaders[k] = home.headers[k]
  const gb = []
  for (const u of [`${BASE}/`, `${BASE}/en/`, `${BASE}/objave/`, `${BASE}/aktual/`]) {
    const r = await get(u, { ua: GOOGLEBOT })
    gb.push({ url: u, status: r.status, location: r.location, xrobots: r.headers['x-robots-tag'] || '', title: r.status === 200 ? parsePage(r.text).title : '' })
  }
  summary.google = {
    verificationFile: ver.status,
    verificationMeta: homePage ? homePage.verification : '',
    homeStatus: home.status,
    homeTitle: homePage ? homePage.title : '',
    homeHeaders,
    googlebotUa: gb,
  }

  // 8. origin of the live sitemaps: raw copies, response headers, cache-busting, deployed revision
  const rawDir = `${OUT}/raw`
  fs.mkdirSync(rawDir, { recursive: true })
  const stamp = Date.now()
  const entries = (t) => (looksXml(t) ? (isSitemapIndex(t) ? parseSitemapIndex(t).length : parseUrlSet(t).length) : 0)
  const headKeys = ['content-type', 'content-length', 'cache-control', 'etag', 'last-modified', 'age', 'cf-cache-status', 'server', 'x-gnk-deploy-revision', 'x-gnk-active-release', 'x-gnk-active-entrypoint', 'x-gnk-explicit-html-route', 'x-gnk-editorial-assets', 'x-gnk-index-contract-injection', 'x-robots-tag']
  const pickHeaders = (h) => { const o = {}; for (const k of headKeys) if (h[k] !== undefined) o[k] = h[k]; return o }
  const saveRaw = (rel, text) => { const f = `${rawDir}${rel}`; fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true }); fs.writeFileSync(f, text) }
  const probes = []
  for (const p of ['/sitemap.xml', '/izdanja/sitemap.xml', '/sitemap-index.xml', '/robots.txt']) {
    const a = await get(`${BASE}${p}`, { accept: 'application/xml,text/xml,text/plain,*/*' })
    const b = await get(`${BASE}${p}?audit=${stamp}`, { accept: 'application/xml,text/xml,text/plain,*/*' })
    probes.push({ path: p, status: a.status, bytes: a.text.length, entries: entries(a.text), headers: pickHeaders(a.headers), allHeaders: a.headers, busted: { status: b.status, bytes: b.text.length, entries: entries(b.text), headers: pickHeaders(b.headers), same: a.text === b.text } })
    if (a.status === 200) saveRaw(p, a.text)
  }
  const verify = { status: ver.status, location: ver.location, headers: pickHeaders(ver.headers), tokenInBody: /google-site-verification:\s*google3f31d1251c985c15\.html/.test(ver.text) }
  if (ver.status >= 300 && ver.status < 400 && ver.location) {
    const target = new URL(ver.location, `${BASE}/`).toString()
    const f = await get(target, { accept: 'text/html' })
    verify.finalUrl = target
    verify.finalStatus = f.status
    verify.finalHeaders = pickHeaders(f.headers)
    verify.tokenInFinalBody = /google-site-verification:\s*google3f31d1251c985c15\.html/.test(f.text)
    verify.finalBody = f.text.slice(0, 600)
    if (f.status === 200) saveRaw('/verify-final.html', f.text)
  }
  if (home.status === 200) saveRaw('/home.html', home.text)
  const missing = []
  for (const sm of summary.sitemaps.listedButMissing) {
    const r = await get(sm, { accept: 'application/xml,text/xml,*/*' })
    missing.push({ url: sm, status: r.status, location: r.location, isIndex: r.status === 200 && isSitemapIndex(r.text), entries: r.status === 200 ? entries(r.text) : 0 })
  }
  let deployed = null
  const rev = String(home.headers['x-gnk-deploy-revision'] || '')
  if (USE_MAIN && /^[0-9a-f]{40}$/.test(rev)) {
    try {
      const rawAt = (path) => execFileSync('gh', ['api', `repos/${REPO}/contents/${path}?ref=${rev}`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      const repoRoot = parseUrlSet(rawAt('apps/portal/sitemap.xml')).map((x) => norm(x.loc))
      const repoIz = parseUrlSet(rawAt('apps/portal/izdanja/sitemap.xml')).map((x) => norm(x.loc))
      const lr = parseUrlSet((await get(`${BASE}/sitemap.xml`, { accept: 'application/xml' })).text).map((x) => norm(x.loc))
      const li = parseUrlSet((await get(`${BASE}/izdanja/sitemap.xml`, { accept: 'application/xml' })).text).map((x) => norm(x.loc))
      const minus = (a, b) => { const sb = new Set(b); return a.filter((u) => !sb.has(u)) }
      const rel = (u) => u.replace(BASE, '')
      deployed = {
        revision: rev,
        root: { repo: repoRoot.length, live: lr.length, repoOnly: minus(repoRoot, lr).map(rel), liveOnly: minus(lr, repoRoot).map(rel) },
        izdanja: { repo: repoIz.length, live: li.length, repoOnly: minus(repoIz, li).map(rel), liveOnly: minus(li, repoIz).map(rel) },
      }
    } catch (e) { deployed = { error: String(e?.message || e).slice(0, 300) } }
  }
  summary.origin = { probes, verification: verify, listedButMissing: missing, deployRevision: rev, deployed }
  fs.writeFileSync(`${rawDir}/headers.json`, JSON.stringify({ probes, verification: verify, listedButMissing: missing, home: home.headers, deployRevision: rev }, null, 2))

  // 7. GitHub Pages site
  const pg = {}
  const prb = await get(`${PAGES}/robots.txt`, { accept: 'text/plain' })
  pg.robotsTxt = prb.status
  pg.robotsSitemaps = prb.status === 200 ? parseRobots(prb.text).sitemaps : []
  const psm = await get(`${PAGES}/sitemap.xml`, { accept: 'application/xml' })
  const pUrls = psm.status === 200 ? parseUrlSet(psm.text) : []
  pg.sitemap = { status: psm.status, urls: pUrls.length, lastmod: pUrls.filter((x) => x.lastmod).length }
  const pRows = await pool(pUrls.map((x) => x.loc), 4, (u) => crawl(u))
  pg.rows = pRows
  pg.ok = pRows.filter((r) => r.status === 200).length
  pg.noindex = pRows.filter((r) => r.flags.includes('noindex')).length
  pg.noCanonical = pRows.filter((r) => r.flags.includes('no_canonical')).length
  pg.noTitle = pRows.filter((r) => r.flags.includes('no_title')).length
  pg.noDesc = pRows.filter((r) => r.flags.includes('no_desc')).length
  pg.thin = pRows.filter((r) => r.flags.includes('thin')).length
  pg.jsonld = pRows.filter((r) => r.jsonld > 0).length
  pg.og = pRows.filter((r) => r.ogTitle).length
  const prss = await get(`${PAGES}/rss.xml`, { accept: 'application/rss+xml,application/xml' })
  pg.rss = { status: prss.status, items: (prss.text.match(/<item\b/g) || []).length, self: one(/<atom:link[^>]*href="([^"]*)"[^>]*rel="self"/i, prss.text) || one(/<atom:link[^>]*rel="self"[^>]*href="([^"]*)"/i, prss.text) }
  const idxHtml = pRows.find((r) => norm(r.url) === norm(`${PAGES}/`))
  const linksToPortal = []
  for (const u of [`${BASE}/`, `${BASE}/gnk-aktual/`, `${BASE}/gnk-aktual/kolumne/`, `${BASE}/autorske-objave/`, `${BASE}/nermin-sefic/`]) {
    const r = await get(u)
    if (r.status === 200 && /masarykovazagreb-pixel\.github\.io/.test(r.text)) linksToPortal.push(u)
  }
  pg.linksFromPortal = linksToPortal
  pg.linksToPortal = /gnk-asg\.hr/.test((await get(`${PAGES}/`).then((r) => r.text)) || '')
  summary.pagesSite = { ...pg, rows: undefined }

  // ---------- outputs ----------
  csv('index-sitemaps.csv', ['url', 'status', 'type', 'urls', 'lastmod', 'min_lastmod', 'max_lastmod', 'images', 'news', 'other_host', 'bytes', 'ms', 'error'], sitemapRows.map((r) => [r.url, r.status, r.type, r.urls, r.lastmod, r.minLastmod, r.maxLastmod, r.images, r.news, r.otherHost, r.bytes, r.ms, r.error]))
  csv('index-urls.csv', ['url', 'sitemap', 'status', 'location', 'x_robots_tag', 'meta_robots', 'canonical', 'title', 'title_len', 'desc_len', 'lang', 'hreflang', 'jsonld', 'text_len', 'bytes', 'ms', 'flags'], crawled.map((r) => [r.url, r.sitemap, r.status, r.location, r.xrobots, r.robots, r.canonical, r.title, r.title.length, r.description.length, r.lang, r.hreflang, r.jsonld, r.textLen, r.bytes, r.ms, r.flags.join(' ')]))
  csv('index-hosts.csv', ['host', 'status', 'location', 'x_robots_tag', 'meta_robots', 'canonical', 'title', 'robots_txt', 'disallow_all', 'indexable', 'error'], hostRows.map((r) => [r.host, r.status, r.location, r.xrobots, r.robots, r.canonical, r.title, r.robotsTxt, r.disallowAll, r.indexable, r.error]))
  csv('index-pages.csv', ['url', 'status', 'x_robots_tag', 'meta_robots', 'canonical', 'title', 'title_len', 'desc_len', 'lang', 'jsonld', 'og_title', 'text_len', 'flags'], pRows.map((r) => [r.url, r.status, r.xrobots, r.robots, r.canonical, r.title, r.title.length, r.description.length, r.lang, r.jsonld, r.ogTitle, r.textLen, r.flags.join(' ')]))

  const L = []
  const table = (header, rows) => { L.push('| ' + header.join(' | ') + ' |', '|' + header.map(() => '---').join('|') + '|'); for (const r of rows) L.push('| ' + r.join(' | ') + ' |'); L.push('') }
  L.push('# Indeksabilnost — javni audit (samo čitanje)', '')
  L.push(`- Vrijeme: ${new Date().toISOString()}`)
  L.push(`- Glavni sustav: ${BASE}`)
  L.push(`- GitHub Pages: ${PAGES}`)
  L.push(`- Pregledano: ${crawled.length} od ${allUrls.size} URL-ova u ${summary.sitemaps.pageSitemaps} page sitemapa (uzorak ${SAMPLE} po sitemapu, istodobno ${CONCURRENCY})`, '')

  L.push('## 1. Sažetak', '')
  table(['stavka', 'vrijednost'], [
    ['robots.txt', `${summary.robots.status}; Sitemap: ${robots.sitemaps.length}; Disallow / za *: ${summary.robots.blocksAll ? 'DA' : 'ne'}; Content-Signal: ${gStar.signal.join(', ') || '—'}`],
    ['sitemap-index.xml', `${summary.sitemaps.count} sitemapa; pogrešaka: ${summary.sitemaps.errors}; page sitemapa: ${summary.sitemaps.pageSitemaps}`],
    ['URL-ova u page sitemapima', `${allUrls.size} (duplikata između sitemapa: ${summary.sitemaps.duplicatesAcrossSitemaps})`],
    ['Glavni sitemap.xml', `${summary.sitemaps.rootUrls} URL-ova`],
    ['Pregledani uzorak', `${crawled.length}: 200 → ${summary.crawl.ok}; preusmjerenja → ${summary.crawl.redirects}; pogreške → ${summary.crawl.errors}`],
    ['noindex u sitemapima', `${summary.crawl.noindex}`],
    ['canonical na drugu adresu', `${summary.crawl.canonicalOther}`],
    ['bez naslova / bez opisa', `${summary.crawl.noTitle} / ${summary.crawl.noDesc}`],
    ['kratke stranice (< 400 znakova teksta)', `${summary.crawl.thin} (${pct(summary.crawl.thin, summary.crawl.ok)} % od 200)`],
    ['Kopije koje su indeksabilne', `${summary.hosts.indexable.length} od ${hostRows.length}: ${summary.hosts.indexable.join(', ') || '—'}`],
    ['Google verifikacija', `datoteka ${summary.google.verificationFile}${verify.finalStatus ? ' → ' + verify.finalStatus : ''}; oznaka u tijelu ${(verify.tokenInFinalBody ?? verify.tokenInBody) ? 'da' : 'ne'}; meta ${summary.google.verificationMeta ? 'da' : 'ne'}`],
    ['GitHub Pages kolumne', `${pg.ok}/${pUrls.length} stranica 200; noindex ${pg.noindex}; bez canonicala ${pg.noCanonical}; robots.txt ${pg.robotsTxt}; link s portala: ${pg.linksFromPortal.length ? pg.linksFromPortal.join(', ') : 'nema'}`],
  ])

  L.push('## 2. robots.txt', '')
  L.push(`- Status: ${rb.status}`)
  L.push(`- Sitemapi navedeni u robots.txt (${robots.sitemaps.length}): ${robots.sitemaps.join(', ')}`)
  L.push(`- Navedeni u robots.txt, ali nisu u sitemap-index.xml: ${summary.sitemaps.listedButMissing.join(', ') || '—'}`)
  L.push(`- User-agent *: Allow [${gStar.allow.join(', ')}], Disallow [${gStar.disallow.join(', ') || '—'}]`)
  L.push(`- Googlebot grupa: ${gBot ? `Allow [${gBot.allow.join(', ')}], Disallow [${gBot.disallow.join(', ') || '—'}]` : 'nema zasebne grupe (vrijedi *)'}`, '')

  L.push('## 3. Sitemapi', '')
  table(['sitemap', 'status', 'vrsta', 'URL', 'lastmod', 'od', 'do', 'ms'], sitemapRows.map((r) => [r.url.replace(BASE, ''), r.status, r.type, r.urls, r.lastmod, r.minLastmod.slice(0, 10), r.maxLastmod.slice(0, 10), r.ms]))
  if (summary.sitemaps.listedButMissing.length) L.push(`Sitemapi iz robots.txt kojih nema u indeksu: ${summary.sitemaps.listedButMissing.join(', ')}`, '')
  const badSitemaps = sitemapRows.filter((r) => r.type.startsWith('http_') || r.type === 'invalid')
  if (badSitemaps.length) { L.push('Sitemapi s pogreškom:', ''); for (const r of badSitemaps) L.push(`- ${r.url}: ${r.type} ${r.error}`); L.push('') }

  L.push('## 4. Pregled uzorka stranica', '')
  table(['status', 'broj'], Object.entries(statusGroups).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v]))
  const listFlag = (title, f, n = 15) => {
    const rows = withFlag(f)
    if (!rows.length) return
    L.push(`### ${title} (${rows.length})`, '')
    for (const r of sampleList(rows, n)) L.push(`- ${short(r.url)} → ${r.status}${r.location ? ' → ' + short(r.location, 60) : ''}${r.canonical && f === 'canonical_other' ? ' (canonical: ' + short(r.canonical, 60) + ')' : ''}${f === 'noindex' ? ' [' + (r.xrobots || r.robots) + ']' : ''}`)
    if (rows.length > n) L.push(`- … još ${rows.length - n} (index-urls.csv)`)
    L.push('')
  }
  listFlag('Preusmjerenja u sitemapima', 'redirect')
  listFlag('Pogreške (4xx/5xx/mreža) u sitemapima', 'http_404')
  listFlag('Pogreške (4xx/5xx/mreža) u sitemapima', 'http_500')
  listFlag('Pogreške (4xx/5xx/mreža) u sitemapima', 'network')
  listFlag('noindex u sitemapu', 'noindex')
  listFlag('Canonical na drugu adresu', 'canonical_other')
  L.push(`Bez canonical oznake: ${summary.crawl.noCanonical}; bez naslova: ${summary.crawl.noTitle}; bez opisa: ${summary.crawl.noDesc}; kratke (< 400 znakova): ${summary.crawl.thin}.`, '')

  L.push('## 5. Usporedba s mainom', '')
  if (!mainInfo) L.push('Preskočeno (MAIN=0).', '')
  else if (mainInfo.error) L.push(`Nije dostupno: ${mainInfo.error}`, '')
  else {
    table(['stavka', 'main', 'živo'], [
      ['apps/portal/sitemap.xml', `${mainInfo.mainRoot} URL-ova`, `${summary.sitemaps.rootUrls} URL-ova`],
      ['izdanja/sitemap.xml', `${mainInfo.mainIzdanja} URL-ova, lastmod ${mainInfo.mainIzdanjaLastmod}, /en/radio/ ${mainInfo.mainIzdanjaEnRadio ? 'da' : 'ne'}`, `${mainInfo.liveIzdanja} URL-ova, lastmod ${mainInfo.liveIzdanjaLastmod}, /en/radio/ ${mainInfo.liveIzdanjaEnRadio ? 'da' : 'ne'}`],
      ['u mainu, nema u živim sitemapima', `${mainInfo.mainOnly}`, `od toga živo 200: ${mainInfo.mainOnlyLive}, indeksabilno: ${mainInfo.mainOnlyIndexable}, nije živo: ${mainInfo.mainOnlyNotLive}`],
      ['u živom glavnom sitemapu, nema na mainu', `${mainInfo.liveOnly}`, ''],
    ])
    const live200 = (mainInfo.mainOnlyRows || []).filter((r) => r.status === 200)
    if (live200.length) {
      L.push(`Stranice koje main navodi, a nijedan živi sitemap ne navodi, ali su žive (${live200.length}):`, '')
      for (const r of sampleList(live200, 40)) L.push(`- ${short(r.url.replace(BASE, ''), 70)} — ${r.title ? short(r.title, 60) : 'bez naslova'}${r.flags.includes('noindex') ? ' [noindex]' : ''}`)
      if (live200.length > 40) L.push(`- … još ${live200.length - 40} (index-main-only.csv)`)
      L.push('')
    }
    const dead = (mainInfo.mainOnlyRows || []).filter((r) => r.status !== 200)
    if (dead.length) {
      L.push(`Stranice koje main navodi, a nisu žive (${dead.length}):`, '')
      for (const r of sampleList(dead, 20)) L.push(`- ${short(r.url.replace(BASE, ''), 70)} → ${r.status}${r.location ? ' → ' + short(r.location, 50) : ''}`)
      if (dead.length > 20) L.push(`- … još ${dead.length - 20} (index-main-only.csv)`)
      L.push('')
    }
    L.push(`U živom glavnom sitemapu, a ne na mainu (${mainInfo.liveOnly}): ${sampleList(mainInfo.liveOnlyList || [], 30).map((u) => u.replace(BASE, '')).join(', ')}`, '')
  }

  L.push('## 6. Kopije i drugi domaćini', '')
  table(['domaćin', 'status', 'odredište', 'X-Robots-Tag', 'meta robots', 'canonical', 'robots.txt', 'indeksabilno'], hostRows.map((r) => [r.host, r.status, short(r.location, 50), r.xrobots || '—', r.robots || '—', short(r.canonical, 50) || '—', `${r.robotsTxt}${r.disallowAll ? ' (Disallow: /)' : ''}`, r.indexable ? 'DA' : 'ne']))

  L.push('## 7. Google verifikacija i zaglavlja naslovnice', '')
  L.push(`- ${BASE}/google3f31d1251c985c15.html → ${ver.status}`)
  L.push(`- meta google-site-verification na /: ${summary.google.verificationMeta || 'nema'}`)
  L.push(`- naslovnica: ${summary.google.homeStatus}, naslov: ${summary.google.homeTitle}`)
  L.push(`- zaglavlja: ${Object.entries(homeHeaders).map(([k, v]) => `${k}=${short(String(v), 60)}`).join('; ') || '—'}`)
  L.push('- zahtjevi s korisničkim agentom Googlebot (runner nije verificirani Googlebot):', '')
  for (const g of gb) L.push(`  - ${g.url.replace(BASE, '') || '/'} → ${g.status}${g.location ? ' → ' + g.location : ''}; naslov: ${short(g.title, 70)}`)
  L.push('')

  L.push('## 8. Podrijetlo živih sitemapa i verifikacija', '')
  table(['putanja', 'status', 'zapisa', 'bajtova', 's keš-busterom', 'isto', 'zaglavlja'], probes.map((p) => [p.path, p.status, p.entries, p.bytes, `${p.busted.status} / ${p.busted.entries} / ${p.busted.bytes}`, p.busted.same ? 'da' : 'NE', Object.entries(p.headers).map(([k, v]) => `${k}=${short(String(v), 70)}`).join('; ') || '—']))
  L.push(`- verifikacijska datoteka: ${ver.status}${verify.location ? ' → ' + verify.location : ''}; konačni status ${verify.finalStatus ?? ver.status}; oznaka u tijelu: ${verify.tokenInFinalBody ?? verify.tokenInBody ? 'da' : 'ne'}`)
  if (verify.finalBody) L.push(`- tijelo konačnog odgovora (prvih 300 znakova): ${short(verify.finalBody.replace(/\s+/g, ' '), 300)}`)
  for (const m of missing) L.push(`- iz robots.txt, a nije u indeksu: ${m.url} → ${m.status}${m.location ? ' → ' + m.location : ''}${m.status === 200 ? ` (${m.isIndex ? 'indeks' : 'urlset'}, ${m.entries} zapisa)` : ''}`)
  if (!deployed) L.push(`- usporedba s revizijom iz zaglavlja: preskočena (revizija "${rev}")`, '')
  else if (deployed.error) L.push(`- usporedba s revizijom iz zaglavlja: ${deployed.error}`, '')
  else {
    L.push(`- revizija iz zaglavlja naslovnice: ${deployed.revision}`, '')
    table(['sitemap', 'u repou na toj reviziji', 'živo', 'samo u repou', 'samo živo'], [
      ['/sitemap.xml', deployed.root.repo, deployed.root.live, deployed.root.repoOnly.length, deployed.root.liveOnly.length],
      ['/izdanja/sitemap.xml', deployed.izdanja.repo, deployed.izdanja.live, deployed.izdanja.repoOnly.length, deployed.izdanja.liveOnly.length],
    ])
    if (deployed.root.repoOnly.length) L.push(`Samo u repou (${deployed.root.repoOnly.length}): ${deployed.root.repoOnly.slice(0, 60).join(', ')}${deployed.root.repoOnly.length > 60 ? ' …' : ''}`, '')
    if (deployed.root.liveOnly.length) L.push(`Samo živo (${deployed.root.liveOnly.length}): ${deployed.root.liveOnly.join(', ')}`, '')
    if (deployed.izdanja.repoOnly.length || deployed.izdanja.liveOnly.length) L.push(`izdanja — samo u repou: ${deployed.izdanja.repoOnly.join(', ') || '—'}; samo živo: ${deployed.izdanja.liveOnly.join(', ') || '—'}`, '')
  }

  L.push('## 9. GitHub Pages: kolumne-nermina-sefica', '')
  table(['stavka', 'vrijednost'], [
    ['robots.txt', `${pg.robotsTxt}${pg.robotsSitemaps.length ? '; Sitemap: ' + pg.robotsSitemaps.join(', ') : ''}`],
    ['sitemap.xml', `${pg.sitemap.status}; ${pg.sitemap.urls} URL-ova; lastmod ${pg.sitemap.lastmod}`],
    ['stranice 200', `${pg.ok}/${pUrls.length}`],
    ['noindex', `${pg.noindex}`],
    ['bez canonical oznake', `${pg.noCanonical}`],
    ['bez naslova / opisa', `${pg.noTitle} / ${pg.noDesc}`],
    ['JSON-LD / Open Graph', `${pg.jsonld} / ${pg.og}`],
    ['kratke stranice (< 400 znakova)', `${pg.thin}`],
    ['rss.xml', `${pg.rss.status}; ${pg.rss.items} stavki; self: ${pg.rss.self || '—'}`],
    ['link s gnk-asg.hr na ovu stranicu', pg.linksFromPortal.length ? pg.linksFromPortal.join(', ') : 'nema u provjerenim stranicama'],
    ['link sa stranice na gnk-asg.hr', pg.linksToPortal ? 'da' : 'ne'],
  ])
  if (idxHtml) L.push(`Naslovnica: „${idxHtml.title}”, opis: „${short(idxHtml.description, 120)}”, lang ${idxHtml.lang}, tekst ${idxHtml.textLen} znakova.`, '')

  L.push('## 10. Nalazi', '')
  const findings = []
  if (summary.robots.blocksAll) findings.push('robots.txt blokira cijeli site za sve korisničke agente.')
  if (summary.sitemaps.errors) findings.push(`${summary.sitemaps.errors} sitemapa vraća pogrešku ili nije ispravan XML.`)
  if (summary.sitemaps.listedButMissing.length) findings.push(`Sitemapi navedeni u robots.txt, ali nisu u sitemap-index.xml: ${summary.sitemaps.listedButMissing.join(', ')}.`)
  if (summary.crawl.redirects) findings.push(`${summary.crawl.redirects} URL-ova u sitemapima preusmjerava (${pct(summary.crawl.redirects, crawled.length)} % uzorka).`)
  if (summary.crawl.errors) findings.push(`${summary.crawl.errors} URL-ova u sitemapima vraća 4xx/5xx ili mrežnu pogrešku.`)
  if (summary.crawl.noindex) findings.push(`${summary.crawl.noindex} URL-ova u sitemapima ima noindex.`)
  if (summary.crawl.canonicalOther) findings.push(`${summary.crawl.canonicalOther} URL-ova u sitemapima ima canonical na drugu adresu.`)
  if (summary.crawl.thin) findings.push(`${summary.crawl.thin} pregledanih stranica ima manje od 400 znakova vidljivog teksta (${pct(summary.crawl.thin, summary.crawl.ok)} %).`)
  if (mainInfo && !mainInfo.error) {
    if (mainInfo.mainOnlyIndexable) findings.push(`${mainInfo.mainOnlyIndexable} stranica koje main navodi žive su i indeksabilne, ali nisu u nijednom živom sitemapu.`)
    if (mainInfo.mainOnlyNotLive) findings.push(`${mainInfo.mainOnlyNotLive} stranica koje main navodi nisu žive.`)
    if (mainInfo.mainRoot !== summary.sitemaps.rootUrls) findings.push(`Glavni sitemap na mainu (${mainInfo.mainRoot}) i živi (${summary.sitemaps.rootUrls}) razlikuju se.`)
  }
  if (summary.hosts.indexable.length) findings.push(`Indeksabilne kopije: ${summary.hosts.indexable.join(', ')}.`)
  if (summary.google.verificationFile !== 200) findings.push(`Datoteka za verifikaciju Googlea vraća ${summary.google.verificationFile}${verify.finalStatus ? ' (konačni status ' + verify.finalStatus + ')' : ''}.`)
  if (probes.some((p) => !p.busted.same)) findings.push('Odgovor za barem jedan sitemap razlikuje se sa i bez keš-bustera.')
  if (deployed && !deployed.error && (deployed.root.repoOnly.length || deployed.root.liveOnly.length)) findings.push(`Živi /sitemap.xml nije datoteka iz repozitorija na reviziji iz zaglavlja (${deployed.revision}): samo u repou ${deployed.root.repoOnly.length}, samo živo ${deployed.root.liveOnly.length}.`)
  if (pg.robotsTxt !== 200) findings.push('GitHub Pages stranica nema robots.txt pa se sitemap ne oglašava.')
  if (pg.noCanonical) findings.push(`GitHub Pages: ${pg.noCanonical} stranica nema canonical oznaku.`)
  if (!pg.linksFromPortal.length) findings.push('GitHub Pages stranica nije povezana ni s jednom provjerenom stranicom gnk-asg.hr.')
  if (!findings.length) findings.push('Nema automatskih nalaza.')
  for (const f of findings) L.push(`- ${f}`)
  L.push('')

  fs.writeFileSync(`${OUT}/index-report.md`, L.join('\n'))
  summary.finished = new Date().toISOString()
  summary.durationSec = Math.round((Date.now() - started) / 1000)
  fs.writeFileSync(`${OUT}/index-summary.json`, JSON.stringify(summary, null, 2))
  console.error(`gotovo za ${summary.durationSec} s: ${crawled.length} pregledano, ${findings.length} nalaza`)
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })

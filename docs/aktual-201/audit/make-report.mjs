#!/usr/bin/env node
// Evaluates candidate feeds against both evidences:
//   1. runner probe (GitHub Actions egress, production parser)
//   2. production status (Cloudflare egress) when the same URL already runs in some edition
// Writes candidates-eval.json and a human-readable report.md.
// Usage: node make-report.mjs <reportsDir> <candidates.json> <baselineCatalog.json> <editions.json> <prCatalog.json|-> <outDir>
import fs from 'node:fs'
import path from 'node:path'

const [reportsDir, candidatesPath, catalogPath, editionsPath, prCatalogArg, outDir] = process.argv.slice(2)
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const live = read(path.join(reportsDir, 'live-editions.json'))
const feeds = read(path.join(reportsDir, 'feeds-audit.json'))
const fallback = read(path.join(reportsDir, 'fallback-audit.json'))
const candidates = read(candidatesPath)
const catalog = read(catalogPath)
const editions = read(editionsPath)
const prCatalog = prCatalogArg && prCatalogArg !== '-' && fs.existsSync(prCatalogArg) ? read(prCatalogArg) : null
fs.mkdirSync(outDir, { recursive: true })

// ---- production evidence by URL ------------------------------------------------------------
const prod = new Map() // url -> {ok, http, error, entries, lastSuccess, editions:Set, linkOnly}
for (const e of live.editions) {
  for (const f of e.sync?.feedsWorking || []) {
    const r = prod.get(f.url) || { ok: false, editions: new Set(), entries: 0 }
    r.ok = true; r.entries = Math.max(r.entries, f.entries || 0); r.editions.add(e.slug); r.linkOnly = r.linkOnly || f.linkOnly
    prod.set(f.url, r)
  }
  for (const f of e.sync?.feedsFailed || []) {
    const r = prod.get(f.url) || { ok: false, editions: new Set(), entries: 0 }
    r.ok = false; r.http = f.http; r.error = f.error; r.lastSuccessAgeMin = f.lastSuccessAgeMin ?? null; r.editions.add(e.slug); r.linkOnly = r.linkOnly || f.linkOnly
    prod.set(f.url, r)
  }
}
const prodInfo = (url) => {
  const r = prod.get(url)
  if (!r) return null
  return { ok: r.ok, http: r.http ?? null, error: r.error ?? null, entries: r.entries, lastSuccessAgeMin: r.lastSuccessAgeMin ?? null, editions: [...r.editions].sort() }
}

const probeByUrl = new Map(feeds.feeds.map((f) => [f.url, f]))
const verdict = (c) => {
  const p = probeByUrl.get(c.url)
  const pr = prodInfo(c.url)
  if (pr && pr.ok) return 'dokazano javno'
  if (p && p.ok && pr && !pr.ok) return 'zapreka (produkcija: ' + (pr.error || pr.http) + ')'
  if (p && p.ok) return 'spremo za test'
  if (pr && !pr.ok) return 'zapreka (produkcija: ' + (pr.error || pr.http) + ')'
  return 'zapreka (' + (p ? (p.error || 'http ' + p.http) : 'nije testirano') + ')'
}

// ---- candidate evaluation ------------------------------------------------------------------
const evalRows = []
for (const [slug, rows] of Object.entries(candidates)) {
  const base = catalog[slug] || []
  const row = { slug, name: editions[slug].name, en: editions[slug].en, lang: editions[slug].lang, baselineFeeds: base.length, candidates: [] }
  for (const c of rows) {
    const p = probeByUrl.get(c.url)
    const pr = prodInfo(c.url)
    row.candidates.push({
      name: c.name, url: c.url, language: c.language, linkOnly: !!c.linkOnly, regionalFallback: !!c.regionalFallback, sourceCountry: c.sourceCountry || '', isNew: !!c.new,
      runner: p ? { ok: p.ok, http: p.http, error: p.error, entries: p.entries, latest: p.latest, follow: p.follow || null } : null,
      production: pr,
      verdict: verdict(c),
    })
  }
  row.byVerdict = {}
  for (const c of row.candidates) row.byVerdict[c.verdict.split(' (')[0]] = (row.byVerdict[c.verdict.split(' (')[0]] || 0) + 1
  evalRows.push(row)
}
const candidatesEval = {
  generatedAt: new Date().toISOString(),
  rubric: { 'dokazano javno': 'feed radi u produkciji (Cloudflare izlaz)', 'spremo za test': 'feed radi s GitHub Actions izlaza; produkciju treba potvrditi nakon objave', zapreka: 'feed ne radi ili u produkciji ili na testu' },
  rows: evalRows,
}
fs.writeFileSync(path.join(outDir, 'candidates-eval.json'), JSON.stringify(candidatesEval, null, 1))

// ---- report --------------------------------------------------------------------------------
const S = live.summary
const F = feeds.summary
const G = fallback.summary
const ed = live.editions
const band = (n) => (n === 0 ? 'P0 (0)' : n < 100 ? '1–99' : n < 400 ? '100–399' : '400+')
const localItems = (e) => (Number.isFinite(e.local?.items) ? e.local.items : -1)
const byItems = [...ed].sort((a, b) => localItems(a) - localItems(b))
const pct = (a, b) => (b ? Math.round((100 * a) / b) + ' %' : '–')
const lines = []
const add = (s = '') => lines.push(s)

add('# Aktual Media 201 — javni audit (samo čitanje)')
add()
add(`- Vrijeme: ${S.finishedAt} (završetak audita uživo); izlaz za test izvora: ${F.egress}`)
add(`- Izdanja na javnom popisu: **${S.editions}**; status dostupan za **${S.statusAvailable}**`)
add(`- Prikazane vijesti (lokalni jezik): ${JSON.stringify(S.bandsByDisplayedItems)}`)
add(`- Izdanja s 0 prikazanih vijesti: **${S.emptyDisplayed.length}**${S.emptyDisplayed.length ? ' — ' + S.emptyDisplayed.join(', ') : ''}`)
add(`- Izdanja s 0 vijesti u bilo kojem jeziku: **${S.emptyAnyLanguage.length}**${S.emptyAnyLanguage.length ? ' — ' + S.emptyAnyLanguage.join(', ') : ''}`)
add(`- Zastarjeli prikaz (stale=true): ${S.staleDisplayed.length}`)
add(`- Konfigurirani izvori (produkcija): **${S.sourcesConfiguredTotal}**; uspješni: **${S.sourcesOkTotal}** (${pct(S.sourcesOkTotal, S.sourcesConfiguredTotal)})`)
add(`- Google News fallback izvori: ${S.googleFallbacksTotal}; uspješni: ${S.googleFallbacksOk}; u produkciji po HTTP statusu: ${JSON.stringify(S.googleFallbackHttp || {})}`)
add(`- Izdanja kojima je lokalni jezik ≠ EN, u lokalnom prikazu imaju 0, a na engleskom > 0 vijesti: ${(S.editionsOnlyEnglish || []).length}`)
add(`- Zastarjeli prikaz (stale) u kojem ipak ima lokalnih vijesti: ${S.staleWithLocalItems ?? '–'}`)
add(`- Vlastiti članci (Aktual Media) u lokalnom prikazu: ukupno ${S.ownItemsLocalTotal ?? '–'} u ${S.editionsWithOwnItems ?? '–'} izdanja; o samom izdanju: u ${S.editionsWithOwnEditionItems ?? '–'} izdanja; izdanja s 0 vanjskih vijesti, ali s vlastitim člancima: ${(S.emptyDisplayedButOwn || []).length}; poslužiteljski prikaz vlastitih članaka u HTML-u: ${S.pageServerOwnRail ?? '–'}/${S.editions}`)
add(`- Stranice izdanja navedene u /aktual/sitemap.xml: ${S.editionsInAktualSitemap ?? '–'}/${S.editions} (URL-ova s ?country= u karti: ${S.aktualSitemapCountryUrls ?? '–'})`)
add(`- Centralni RSS (/aktual/api/rss/central): HTTP ${S.centralRss?.http ?? '–'}, stavki ${S.centralRss?.items ?? '–'}, demo stavki s #item-N: ${S.centralRss?.demoItems ?? '–'}; oglašava ga ${S.editionsDeclaringCentralRss ?? '–'} stranica izdanja`)
add(`- Sinkronizacija: zadnji run (min) min/medijan/max = ${S.lastRunAgeMin.min}/${S.lastRunAgeMin.median}/${S.lastRunAgeMin.max}; stariji od 6 min: ${S.lastRunOlderThan6Min.length}; stariji od 15 min: ${S.lastRunOlderThan15Min.length}`)
add(`- Kadencija (medijan između runova): ${S.cadenceMedianMin} min; runova u zadnjem satu: min ${S.runsLastHourMin}, medijan ${S.runsLastHourMedian}`)
add(`- Stranice izdanja: HTTP != 200: ${S.pageNot200.length}; bez canonicala: ${S.pageCanonicalMissing.length}; canonical na drugom hostu: ${S.pageCanonicalWrongHost.length}; noindex: ${S.pageNoindex.length}; sa server-side vijestima u HTML-u: ${S.pageServerNews}/${S.editions}`)
add(`- Indeksiranje: root sitemap-index sadrži /aktual/: ${S.rootSitemapIndexHasAktual ? 'da' : 'NE'}; root robots.txt navodi /aktual/ sitemap: ${S.rootRobotsHasAktualSitemap ? 'da' : 'NE'}`)
add()
add('## 1. Izdanja po broju prikazanih vijesti (lokalni jezik)')
add()
add('| izdanje | država | jezik | izvori konf./OK | vijesti (lokalno) | vijesti (EN) | vlastiti članci | zadnji run (min) | zadnji uspjeh (min) | neuspjeli izvori |')
add('|---|---|---|---|---|---|---|---|---|---|')
for (const e of byItems) {
  const fails = (e.sync?.feedsFailed || []).map((f) => `${f.name} [${f.error || f.http}]`).slice(0, 4).join('; ')
  add(`| ${e.slug} | ${e.en} | ${e.lang} | ${e.sync?.sourcesConfigured ?? '–'}/${e.sync?.sourcesOk ?? '–'} | ${localItems(e)} | ${e.english?.items ?? '–'} | ${e.local?.own ?? '–'} | ${e.sync?.lastRunAgeMin ?? '–'} | ${e.sync?.lastSuccessAgeMin ?? '–'} | ${fails} |`)
}
add()
add('## 2. Test izvora (produkcijski parser, GitHub Actions izlaz)')
add()
add(`- Jedinstvenih feedova: ${F.uniqueFeeds}; radi: **${F.working}**; ne radi: **${F.failing}**`)
add(`- Bazni katalog: ${F.baselineFeeds} feedova, radi ${F.baselineWorking}`)
add(`- Razlozi neuspjeha: ${JSON.stringify(F.failingByReason)}`)
add(`- Preusmjeravanje (3xx) među neuspjelima: ${F.redirecting}; popravljivo praćenjem preusmjeravanja: ${F.redirectFixable}`)
add(`- Izdanja bez ijednog konfiguriranog feeda: ${F.editionsWithZeroConfiguredFeeds.length} — ${F.editionsWithZeroConfiguredFeeds.join(', ')}`)
add(`- Izdanja s konfiguriranim feedovima ali nijednim koji radi: ${F.editionsWithNoWorkingBaselineFeed.length} — ${F.editionsWithNoWorkingBaselineFeed.join(', ')}`)
add()
add('### 2a. Bazni feedovi koji ne rade (prvih 80 po važnosti: prvo oni u izdanjima s malo vijesti)')
add()
add('| feed | URL | HTTP | greška | izdanja | preusmjeravanje radi? |')
add('|---|---|---|---|---|---|')
const failing = feeds.feeds.filter((f) => !f.ok).sort((a, b) => a.usedBy.length - b.usedBy.length || a.url.localeCompare(b.url)).slice(0, 80)
for (const f of failing) add(`| ${f.name} | ${f.url} | ${f.http} | ${f.error} | ${f.usedBy.map((u) => u.slug).slice(0, 6).join(', ')} | ${f.follow ? (f.follow.entries > 0 ? 'da (' + f.follow.entries + ')' : 'ne') : '–'} |`)
add()
add('## 3. Google News fallback (simulacija pravila iz workera)')
add()
add(`- Testirano izdanja: ${G.fallbackTested}; sadašnji EN fallback radi: ${G.fallbackCurrentEnWorks}; predloženi EN upit (država + varijante imena, 7 dana) radi: ${G.fallbackProposedEnWorks}; predloženi lokalni upit radi: ${G.fallbackProposedLocalWorks}`)
add()
add('| izdanje | konf. feedova | sadašnji EN fallback | predloženi EN (pogoci) | predloženi lokalni (pogoci) |')
add('|---|---|---|---|---|')
for (const f of fallback.fallback) add(`| ${f.slug} | ${f.configured} | ${f.currentEnFallback ? (f.currentEnFallback.ok ? 'radi' : 'ne (' + (f.currentEnFallback.error || f.currentEnFallback.http) + ')') : 'nema'} | ${f.proposedEn.ok ? 'radi (' + f.proposedEn.hits + ')' : 'ne (' + (f.proposedEn.error || f.proposedEn.http) + ')'} | ${f.proposedLocal ? (f.proposedLocal.ok ? 'radi (' + f.proposedLocal.hits + ')' : 'ne (' + (f.proposedLocal.error || f.proposedLocal.http) + ')') : '–'} |`)
add()
add('## 4. Kandidati za proširenje kataloga')
add()
add('Rubrika: **dokazano javno** = feed već radi u produkciji; **spremo za test** = radi na testu, produkciju potvrditi nakon objave; **zapreka** = ne radi.')
add()
add('| izdanje | jezik | baznih feedova | dokazano javno | spremno za test | zapreka |')
add('|---|---|---|---|---|---|')
for (const r of evalRows) add(`| ${r.slug} (${r.en}) | ${r.lang} | ${r.baselineFeeds} | ${r.byVerdict['dokazano javno'] || 0} | ${r.byVerdict['spremo za test'] || 0} | ${r.byVerdict.zapreka || 0} |`)
add()
add('### 4a. Pojedinačni kandidati')
add()
add('| izdanje | kandidat | URL | jezik | linkOnly | regionalni izvor | test (HTTP, greška, broj) | produkcija | ocjena |')
add('|---|---|---|---|---|---|---|---|---|')
for (const r of evalRows) for (const c of r.candidates) {
  const t = c.runner ? `${c.runner.ok ? 'OK' : 'ne'} (${c.runner.http}, ${c.runner.error || '–'}, ${c.runner.entries})` : '–'
  const p = c.production ? (c.production.ok ? `OK u ${c.production.editions.length} izd.` : `ne (${c.production.error || c.production.http})`) : 'nema'
  add(`| ${r.slug} | ${c.name} | ${c.url} | ${c.language} | ${c.linkOnly ? 'da' : 'ne'} | ${c.sourceCountry || '–'} | ${t} | ${p} | ${c.verdict} |`)
}
add()
add('## 5. SEO datoteke i ključne stranice')
add()
add('| putanja | HTTP | veličina | tip | URL-ova | lastmod | spominje aktual |')
add('|---|---|---|---|---|---|---|')
for (const [p, r] of Object.entries(live.root)) add(`| ${p} | ${r.http} | ${r.bytes} | ${r.contentType} | ${r.urls ?? '–'} | ${r.lastmods ?? '–'} | ${r.mentionsAktual ?? '–'} |`)
add()
add('| stranica | HTTP | naslov | canonical | robots | opis (duljina) | ključne riječi | JSON-LD | linkova na /aktual |')
add('|---|---|---|---|---|---|---|---|---|')
for (const p of live.pages) add(`| ${p.path} | ${p.http}${p.location ? ' → ' + p.location : ''} | ${(p.title || '').slice(0, 70)} | ${p.canonical || '–'} | ${p.robots || p.xRobotsTag || '–'} | ${p.description ? p.description.length : '–'} | ${p.keywords ? 'da' : 'ne'} | ${(p.jsonLdTypes || []).join(', ') || '–'} | ${p.anchorsToAktual ?? '–'} |`)
add()
if (prCatalog) {
  add('## 6. Usporedba s PR-om #588')
  add()
  const changed = Object.keys(catalog).filter((k) => JSON.stringify(catalog[k]) !== JSON.stringify(prCatalog[k]))
  add(`- Izmijenjena izdanja u #588: ${changed.length} — ${changed.join(', ')}`)
  add(`- Feedova: baza ${Object.values(catalog).reduce((a, v) => a + v.length, 0)} → #588 ${Object.values(prCatalog).reduce((a, v) => a + v.length, 0)}`)
  add(`- Izdanja bez feeda: baza ${Object.values(catalog).filter((v) => !v.length).length} → #588 ${Object.values(prCatalog).filter((v) => !v.length).length}`)
  const prNew = new Map()
  for (const [slug, rows] of Object.entries(prCatalog)) for (const f of rows) if (!catalog[slug].some((x) => x.url === f.url)) prNew.set(f.url, slug)
  const prEval = {}
  for (const [url, slug] of prNew) {
    const p = probeByUrl.get(url); const pr = prodInfo(url)
    const v = pr && pr.ok ? 'dokazano javno' : p && p.ok ? 'spremo za test' : 'zapreka'
    prEval[v] = (prEval[v] || 0) + 1
    if (v === 'zapreka') add(`  - zapreka u #588: ${slug} — ${url} (${p ? p.error || p.http : '?'}${pr ? '; produkcija: ' + (pr.error || pr.http) : ''})`)
  }
  add(`- Ocjena novih feedova iz #588: ${JSON.stringify(prEval)}`)
}
if (S.novosti) {
  const N = S.novosti
  add('## 7. Novosti paket (zasebni Worker, /gnk-aktual/novosti/)')
  add()
  add(`- Imenik: HTTP ${N.directory.http}; redaka ${N.directory.rows ?? '–'}, označenih aktivnim ${N.directory.activeRows ?? '–'}; profila u imeniku: ${N.directory.profiles} (stranica tvrdi ${N.directory.claimedProfiles ?? '–'}); s vlastitim RSS-om: ${N.directory.withOwnFeed} (stranica tvrdi ${N.directory.claimedWithFeed ?? '–'}); stanje: ${N.directory.state}`)
  add(`- XML nacionalnih izdanja: HTTP ${N.sitemap.http}; URL-ova ${N.sitemap.urls}; jedinstvenih izdanja ${N.sitemap.uniqueEditions}; neprepoznatih ${N.sitemap.unparsed}`)
  add(`- Skup imenika (vlastiti RSS) = skup XML-a: ${N.setsEqual ? 'da' : 'NE'}${N.onlyInDirectory.length ? '; samo u imeniku: ' + N.onlyInDirectory.join(', ') : ''}${N.onlyInSitemap.length ? '; samo u XML-u: ' + N.onlyInSitemap.join(', ') : ''}`)
  add(`- Profila bez vlastitog RSS-a: ${N.profilesWithoutFeed}; RSS-ova bez profila u imeniku: ${N.feedsWithoutProfile.length ? N.feedsWithoutProfile.join(', ') : 'nema'}`)
  add(`- Gvatemala: izdanje HTTP ${N.gvatemala.http}; feed HTTP ${N.gvatemala.feedHttp}; urednički profil HTTP ${N.gvatemala.profileHttp}; u imeniku: ${N.gvatemala.inDirectory ? 'da' : 'ne'}; u XML-u: ${N.gvatemala.inSitemap ? 'da' : 'ne'}`)
  add()
}
fs.writeFileSync(path.join(outDir, 'report.md'), lines.join('\n') + '\n')
console.log('report.md:', lines.length, 'redaka; candidates-eval.json:', evalRows.length, 'izdanja')
process.exit(0)

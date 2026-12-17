// node --test status.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const html = fs.readFileSync(new URL('./status.html', import.meta.url), 'utf8')
const pure = html.split('/*PURE-BEGIN*/')[1].split('/*PURE-END*/')[0]
const { band, availability, summarize, yesterday, rowFrom, BANDS } = new Function(pure + '\nreturn {band,availability,summarize,yesterday,rowFrom,BANDS};')()

test('band boundaries follow the handoff control levels', () => {
  assert.deepEqual([0, 1, 99, 100, 399, 400, 5000].map(band), ['P0', '1–99', '1–99', '100–399', '100–399', '400+', '400+'])
  assert.equal(band(undefined), 'P0')
  assert.equal(band('12'), '1–99')
  assert.deepEqual(BANDS, ['P0', '1–99', '100–399', '400+'])
})

test('availability uses only the last 24 hours of runs', () => {
  const now = Date.parse('2026-12-12T12:00:00Z')
  const h = (min, ok, cfg) => [now - min * 60000, ok, cfg]
  const r = availability([h(5, 3, 3), h(10, 1, 3), h(15, 0, 3), h(20, 2, 2), h(1500, 3, 3), h(-5, 3, 3)], now)
  assert.equal(r.runs, 4)
  assert.equal(r.any, 3 / 4)
  assert.equal(r.all, 2 / 4)
  assert.deepEqual(availability([], now), { runs: 0, any: null, all: null })
  assert.deepEqual(availability(null, now), { runs: 0, any: null, all: null })
  assert.equal(availability([[now, 1, 1], 'x', [now, 2], null, [now - 200000000, 1, 1]], now).runs, 2)
})

test('summarize counts bands, errors, stale editions and mean availability', () => {
  const rows = [
    { sourcesConfigured: 3, sourcesOk: 2, news: 0, ageMin: 1, avail: { any: 1 } },
    { sourcesConfigured: 2, sourcesOk: 1, news: 50, ageMin: 12, avail: { any: 0.5 } },
    { sourcesConfigured: 10, sourcesOk: 10, news: 250, ageMin: 2, avail: { any: 1 } },
    { sourcesConfigured: 20, sourcesOk: 20, news: 450, ageMin: 2, avail: { any: null } },
    { error: true },
  ]
  const s = summarize(rows)
  assert.equal(s.editions, 5)
  assert.equal(s.errors, 1)
  assert.equal(s.configured, 35)
  assert.equal(s.ok, 33)
  assert.deepEqual(s.bands, { 'P0': 1, '1–99': 1, '100–399': 1, '400+': 1 })
  assert.equal(s.stale, 1)
  assert.equal(s.maxAgeMin, 12)
  assert.equal(s.availabilityMean, (1 + 0.5 + 1) / 3)
  assert.deepEqual(summarize([]).bands, { 'P0': 0, '1–99': 0, '100–399': 0, '400+': 0 })
})

test('yesterday keeps only the previous UTC day and groups by source', () => {
  const now = Date.parse('2026-12-12T01:30:00Z')
  const items = [
    { title: 'a', date: '2026-12-11T23:59:00Z', sourceName: 'B' },
    { title: 'b', date: '2026-12-11T00:00:00Z', sourceName: 'A' },
    { title: 'c', date: '2026-12-11T12:00:00Z', sourceName: 'A' },
    { title: 'd', date: '2026-12-12T00:00:00Z', sourceName: 'A' },
    { title: 'e', date: '2026-10-11T12:00:00Z', sourceName: 'A' },
    { title: 'f', date: 'nije datum', sourceName: 'A' },
    { title: 'g', date: '2026-12-11T08:00:00Z' },
  ]
  const y = yesterday(items, now)
  assert.equal(y.date, '2026-12-11')
  assert.deepEqual(y.items.map((x) => x.title), ['a', 'b', 'c', 'g'])
  assert.deepEqual(y.bySource, [['A', 2], ['(nepoznat izvor)', 1], ['B', 1]])
  assert.deepEqual(yesterday(null, now).items, [])
  // own articles of other countries (mixed into /api/news since 12. 12. 2026.) are not part of the edition's digest
  const mixed = [
    { title: 'vanjski', date: '2026-12-11T10:00:00Z', sourceName: 'B', country: 'antigva' },
    { title: 'vlastiti o izdanju', date: '2026-12-11T11:00:00Z', sourceName: 'Aktual Media', sourceId: 'aktual-media', country: 'antigva', link: '/aktual/vijesti/a-000000000000/en/' },
    { title: 'tudi vlastiti', date: '2026-12-11T12:00:00Z', sourceName: 'Aktual Media', sourceId: 'aktual-media', country: 'hrvatska', link: '/aktual/vijesti/b-000000000000/en/' },
  ]
  assert.deepEqual(yesterday(mixed, now, 'antigva').items.map((x) => x.title), ['vanjski', 'vlastiti o izdanju'])
  assert.deepEqual(yesterday(mixed, now).items.map((x) => x.title), ['vanjski', 'vlastiti o izdanju', 'tudi vlastiti'])
  assert.equal(yesterday([], now).date, '2026-12-11')
})

test('rowFrom validates the status payload and lists only real failures', () => {
  const now = Date.parse('2026-12-12T12:00:00Z')
  const meta = { name: 'Antigua i Barbuda', en: 'Antigua & Barbuda', lang: 'en', code: 'AG' }
  const status = {
    country: 'antigva', sourcesConfigured: 2, sourcesOk: 1, news: 10, lastRun: now - 120000, lastSuccess: now - 60000,
    history: [[now - 300000, 1, 2], [now - 600000, 0, 2]],
    feeds: [{ name: 'Antigua Observer', ok: true }, { name: 'Google News', ok: false, skipped: false, http: 503, error: 'http' }, { name: 'Preskočen', ok: false, skipped: true }],
  }
  const r = rowFrom('antigva', meta, status, now)
  assert.equal(r.error, false)
  assert.equal(r.sourcesOk, 1)
  assert.equal(r.ageMin, 2)
  assert.equal(r.successAgeMin, 1)
  assert.equal(r.avail.any, 0.5)
  assert.deepEqual(r.failed, [{ name: 'Google News', http: 503, error: 'http' }])
  assert.equal(rowFrom('antigva', meta, null, now).error, true)
  assert.equal(rowFrom('antigva', meta, { country: 'druga' }, now).error, true)
})

test('page is self-contained, not indexed and labels the SOC as a simulation', () => {
  assert.equal(html.split('</script>').length, 2)
  assert(!/<script[^>]+src=/.test(html))
  assert(!/<link[^>]+rel="stylesheet"/.test(html))
  assert(html.includes('<meta name="robots" content="noindex, follow">'))
  assert(html.includes('<link rel="canonical" href="https://gnk-asg.hr/aktual/status">'))
  assert(html.includes('href="https://aktualmedia.netlify.app/" target="_blank" rel="noopener noreferrer"'))
  assert(/simulirani demonstracijski prikaz/.test(html))
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  for (const ref of [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map((m) => m[1])) assert(ids.includes(ref), 'aria-labelledby target exists: ' + ref)
  for (const ref of [...html.matchAll(/<label for="([^"]+)"/g)].map((m) => m[1])) assert(ids.includes(ref), 'label target exists: ' + ref)
})

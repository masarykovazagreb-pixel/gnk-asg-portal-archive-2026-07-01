// node --test status.smoke.test.mjs
// Runs the whole inline script of status.html against a minimal DOM and a mocked API.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const html = fs.readFileSync(new URL('./status.html', import.meta.url), 'utf8')
const script = html.split('<script>')[1].split('</script>')[0]

function element(id = '') {
  const el = {
    id, dataset: {}, children: [], options: [], listeners: {}, _value: '', textContent: '', innerHTML: '', type: '', selected: false,
    appendChild(child) { this.children.push(child); if (this.id === 'odabir') this.options.push(child); return child },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn) },
    setAttribute(k, v) { this[k] = v },
    getAttribute(k) { return this[k] },
    scrollIntoView() {},
    fire(type, target = el) { for (const fn of this.listeners[type] || []) fn({ target }) },
    get value() { const sel = this.options.find((o) => o.selected); return sel ? sel.value : (this.options[0] ? this.options[0].value : this._value) },
    set value(v) { this._value = v },
  }
  return el
}

function makeDocument() {
  const els = new Map()
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) els.set(m[1], element(m[1]))
  return {
    hidden: false,
    listeners: {},
    getElementById(id) { if (!els.has(id)) throw new Error('Nepoznat element: ' + id); return els.get(id) },
    createElement(tag) { return element(tag) },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn) },
    els,
  }
}

const now = Date.now()
const izdanja = {
  hrvatska: { name: 'Hrvatska', en: 'Croatia', lang: 'hr', code: 'HR' },
  antigva: { name: 'Antigua i Barbuda', en: 'Antigua & Barbuda', lang: 'en', code: 'AG' },
  prazna: { name: 'Prazna', en: 'Empty', lang: 'es', code: 'XX' },
}
const status = {
  hrvatska: { country: 'hrvatska', sourcesConfigured: 46, sourcesOk: 43, news: 239, lastRun: now - 60000, lastSuccess: now - 60000, history: [[now - 300000, 43, 46], [now - 600000, 40, 46]], feeds: [{ name: 'Loš', ok: false, skipped: false, http: 503, error: 'http' }] },
  antigva: { country: 'antigva', sourcesConfigured: 2, sourcesOk: 1, news: 10, lastRun: now - 120000, lastSuccess: now - 120000, history: [[now - 300000, 1, 2]], feeds: [] },
  prazna: { country: 'prazna', sourcesConfigured: 0, sourcesOk: 0, news: 0, lastRun: now - 120000, lastSuccess: null, history: [[now - 300000, 0, 0]], feeds: [] },
}
const y = new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate() - 1, 10, 0, 0)).toISOString()
const news = {
  antigva: { country: 'antigva', lang: 'en', items: [{ title: 'Antigua vijest', link: 'https://antiguaobserver.com/a', date: y, sourceName: 'Antigua Observer' }, { title: 'Danas', link: 'https://antiguaobserver.com/b', date: new Date(now).toISOString(), sourceName: 'Antigua Observer' },
    { title: 'Tuđi vlastiti članak', link: '/aktual/analize/strani-000000000000/en/', date: y, sourceName: 'Aktual Media', sourceId: 'aktual-media', country: 'hrvatska' },
    { title: 'Vlastiti članak o Antigvi', link: '/aktual/vijesti/antigva-000000000000/en/', date: y, sourceName: 'Aktual Media', sourceId: 'aktual-media', country: 'antigva' }] },
  hrvatska: { country: 'hrvatska', lang: 'hr', items: [] },
}
const calls = []
const fetchMock = async (url) => {
  calls.push(url)
  const json = (v) => ({ ok: true, status: 200, json: async () => v })
  if (url === '/aktual/izdanja.json') return json(izdanja)
  const m = url.match(/\/aktual\/api\/sync\/status\/(.+)$/)
  if (m) { const s = status[decodeURIComponent(m[1])]; return s ? json(s) : { ok: false, status: 404 } }
  const n = url.match(/\/aktual\/api\/news\?country=([^&]+)&limit=300/)
  if (n) return json(news[decodeURIComponent(n[1])] || { items: [] })
  throw new Error('Neočekivan URL: ' + url)
}

const settle = () => new Promise((r) => setTimeout(r, 60))

test('page renders the live strip, cards, filters and table from the public API', async () => {
  const document = makeDocument()
  new Function('document', 'fetch', 'setInterval', script)(document, fetchMock, () => 0)
  await settle()
  const traka = document.els.get('traka').innerHTML
  assert.match(traka, /3 izdanja/)
  assert.match(traka, /izvori 44\/48 \(92 %\)/)
  assert.match(traka, /bez vijesti: 1/)
  assert.match(traka, /zadnji ciklus prije 2 min/)
  const cards = document.els.get('kartice').innerHTML
  assert.equal(cards.split('class="card"').length - 1, 9)
  assert.match(cards, /izdanja bez vijesti \(P0\)/)
  const table = document.els.get('tablica').innerHTML
  for (const name of ['Croatia', 'Antigua &amp; Barbuda', 'Empty']) assert(table.includes(name), name)
  assert.match(table, /class="badge b-P0">P0</)
  assert.match(table, /class="badge b-100">100–399</)
  assert.match(table, /1 izvora ne radi/)
  assert.equal(document.els.get('odabir').options.length, 3)
  assert.equal(document.els.get('odabir').value, 'hrvatska')
  assert.match(document.els.get('opis-tablice').textContent, /Prikazano 3 od 3 izdanja/)

  // search narrows the table
  document.els.get('pretraga').fire('input', { value: 'ant' })
  assert.match(document.els.get('tablica').innerHTML, /Antigua &amp; Barbuda/)
  assert(!document.els.get('tablica').innerHTML.includes('Croatia'))
  document.els.get('pretraga').fire('input', { value: '' })

  // band filter
  const filters = document.els.get('filtri').children
  assert.equal(filters.length, 5)
  assert.equal(filters[0].textContent, 'Sve (3)')
  assert.equal(filters[1].textContent, 'P0 (1)')
  filters[1].fire('click')
  assert.equal(filters[1].getAttribute('aria-pressed'), 'true')
  assert.match(document.els.get('tablica').innerHTML, /Empty/)
  assert(!document.els.get('tablica').innerHTML.includes('Croatia'))
  filters[0].fire('click')
  assert.match(document.els.get('opis-tablice').textContent, /Prikazano 3 od 3/)

  // "Jučer" opens the previous-day digest for the chosen edition
  document.els.get('tablica').fire('click', { dataset: { slug: 'antigva' } })
  await settle()
  const out = document.els.get('jucer-izlaz').innerHTML
  assert.match(out, /antigva/)
  assert.match(out, /2 naslova objavljenih/)
  assert.match(out, /Antigua Observer \(1\)/)
  assert.match(out, /Aktual Media \(1\)/)
  assert.match(out, /<a href="\/aktual\/vijesti\/antigva-000000000000\/en\/" rel="nofollow noopener">Vlastiti članak o Antigvi<\/a>/)
  assert(!out.includes('Tuđi vlastiti članak'))
  assert.match(out, /<a href="https:\/\/antiguaobserver\.com\/a" rel="nofollow noopener">Antigua vijest<\/a>/)
  assert(!out.includes('Danas'))

  // an edition without yesterday's items gets a clear message
  document.els.get('odabir').value = 'hrvatska'
  document.els.get('prikazi').fire('click')
  await settle()
  assert.match(document.els.get('jucer-izlaz').innerHTML, /nema naslova s datumom/)

  // every request stayed on the same origin and used the public endpoints
  assert(calls.every((u) => u.startsWith('/aktual/')))
  assert.equal(calls.filter((u) => u.includes('/api/sync/status/')).length, 3)
})

test('page survives an API outage and a failing edition', async () => {
  const document = makeDocument()
  const failing = async (url) => {
    if (url === '/aktual/izdanja.json') return { ok: true, status: 200, json: async () => izdanja }
    if (url.includes('/api/sync/status/hrvatska')) throw new Error('mreža')
    if (url.includes('/api/sync/status/')) return { ok: false, status: 503 }
    throw new Error('Neočekivan URL: ' + url)
  }
  new Function('document', 'fetch', 'setInterval', script)(document, failing, () => 0)
  await settle()
  assert.match(document.els.get('tablica').innerHTML, /Podaci o stanju nisu dostupni/)
  assert.match(document.els.get('traka').innerHTML, /3 izdanja/)
  assert.match(document.els.get('traka').innerHTML, /izvori 0\/0/)
  assert.match(document.els.get('traka').innerHTML, /nedostupno: 3/)
  assert.equal(document.els.get('tablica').innerHTML.split('Podaci o stanju nisu dostupni').length - 1, 3)

  const outage = makeDocument()
  new Function('document', 'fetch', 'setInterval', script)(outage, async () => ({ ok: false, status: 500 }), () => 0)
  await settle()
  assert.match(outage.els.get('traka').textContent, /Podaci nisu dostupni \(HTTP 500\)/)
})

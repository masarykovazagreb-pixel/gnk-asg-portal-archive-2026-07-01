// node --test seo-news.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { selectItems, newsMarkup, safeUrl, editionName } from './seo-news.js'

const item = (over = {}) => ({ title: 'Naslov', link: 'https://izvor.example/clanak', date: '2026-12-12T10:00:00.000Z', sourceName: 'Izvor', language: 'hr', ...over })
const data = (items, lang = 'hr') => ({ country: 'hrvatska', localLanguage: lang, lastRun: 1797070000000, lastSuccess: 1797070000000, items })

test('safeUrl accepts only public https links', () => {
  assert.equal(safeUrl('https://a.example/x?utm_source=y#z'), 'https://a.example/x?utm_source=y#z')
  for (const bad of ['http://a.example/x', 'javascript:alert(1)', 'https://user:pass@a.example/x', 'data:text/html,x', '', null, 'https://a.example/' + 'x'.repeat(1700)]) assert.equal(safeUrl(bad), '')
})

test('selectItems keeps the local language, accepts srp for sr, drops everything else', () => {
  const items = [item({ title: 'HR' }), item({ title: 'EN', language: 'en', link: 'https://izvor.example/en' }), item({ title: 'SRP', language: 'srp', link: 'https://izvor.example/srp' }), item({ title: 'DE', language: 'de', link: 'https://izvor.example/de' })]
  assert.deepEqual(selectItems(data(items, 'hr')).map((x) => x.title), ['HR'])
  assert.deepEqual(selectItems(data(items, 'sr')).map((x) => x.title), ['SRP'])
  assert.deepEqual(selectItems(data(items, 'hr'), 'en').map((x) => x.title), ['EN'])
})

test('selectItems removes duplicates, invalid rows and honours the limit', () => {
  const items = [
    item({ title: 'Prvi' }),
    item({ title: 'Duplikat', link: 'https://izvor.example/clanak' }),
    item({ title: 'Bez datuma', date: 'nije datum', link: 'https://izvor.example/2' }),
    item({ title: 'Loša poveznica', link: 'http://izvor.example/3' }),
    item({ title: '  ', link: 'https://izvor.example/4' }),
    item({ title: 'Drugi', link: 'https://izvor.example/5' }),
    item({ title: 'Treći', link: 'https://izvor.example/6' }),
  ]
  const out = selectItems(data(items), 'local', 2)
  assert.deepEqual(out.map((x) => x.title), ['Prvi', 'Drugi'])
  assert.deepEqual(selectItems(null), [])
  assert.deepEqual(selectItems({ items: 'x' }), [])
})

test('newsMarkup escapes untrusted text and never closes the JSON-LD block', () => {
  const items = [item({ title: '</script><img src=x onerror=alert(1)> "navod"', sourceName: 'Izvor & <b>k</b>', link: 'https://izvor.example/a?b=1&c=2' })]
  const html = newsMarkup(items, { name: 'Hrvatska', updated: 1797070000000 })
  assert(!html.includes('<img'))
  assert(!html.includes('</script><img'))
  assert.equal(html.split('</script>').length, 2, 'exactly one closing script tag')
  assert(html.includes('&lt;/script&gt;&lt;img'))
  assert(html.includes('rel="nofollow noopener"'))
  assert(html.includes('href="https://izvor.example/a?b=1&amp;c=2"'))
  const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
  assert.equal(json['@type'], 'ItemList')
  assert.equal(json.numberOfItems, 1)
  assert.equal(json.itemListElement[0]['@type'], 'ListItem')
  assert.equal(json.itemListElement[0].position, 1)
  assert.equal(json.itemListElement[0].name, items[0].title)
  assert.equal(json.itemListElement[0].url, items[0].link)
  assert(!html.includes('NewsArticle'), 'linked third-party articles are not marked up as NewsArticle')
  assert(html.includes('Najnovije vijesti iz izvora — Hrvatska'))
  assert(html.includes('<time datetime="2026-12-12T10:00:00.000Z">2026-12-12</time>'))
})

test('newsMarkup limits JSON-LD, uses English labels and returns empty for no items', () => {
  const items = Array.from({ length: 60 }, (_, i) => item({ title: 'Vijest ' + i, link: 'https://izvor.example/' + i }))
  const html = newsMarkup(items, { lang: 'en', name: 'Antigua & Barbuda', updated: 1797070000000 })
  assert(html.includes('Latest headlines from the sources — Antigua &amp; Barbuda'))
  const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
  assert.equal(json.numberOfItems, 60)
  assert.equal(json.itemListElement.length, 50)
  assert.equal(html.split('<li>').length - 1, 60)
  assert.equal(newsMarkup([], { name: 'X' }), '')
  assert.equal(newsMarkup(null), '')
})

test('editionName prefers geo.json, then the page title, then the slug', () => {
  const geo = { HR: { country: 'hrvatska', countryName: 'Hrvatska' }, AG: { country: 'antigva', countryName: 'Antigua i Barbuda' } }
  assert.equal(editionName('antigva', geo, 'Antigua i Barbuda | Aktual Media'), 'Antigua i Barbuda')
  assert.equal(editionName('japan', geo, '日本 | Aktual Media'), '日本')
  assert.equal(editionName('nepoznato', geo, ''), 'nepoznato')
  assert.equal(editionName('x', null, 'X | Y'), 'X')
})

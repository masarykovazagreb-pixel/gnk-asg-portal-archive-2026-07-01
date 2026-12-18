#!/usr/bin/env node
// Provjera zakrpe za Googleovu datoteku vlasništva (Search Console).
// Upotreba: node verification-file.test.mjs [putanja do src direktorija Workerja]
// Zadano: workers/gnk-asg-direct-operator/src (iz korijena repozitorija, nakon primjene zakrpe).
import assert from 'node:assert/strict'
import { register } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

// Workerov src uvozi 'cloudflare:email'; u običnom Nodeu taj modul zamjenjuje lokalna kopija.
register('./cloudflare-loader.mjs', import.meta.url)

const src = path.resolve(process.argv[2] || 'workers/gnk-asg-direct-operator/src')
const mod = await import(pathToFileURL(path.join(src, 'index-digital-workforce-v1.js')).href)
const worker = mod.default
const EXPECTED = 'google-site-verification: google3f31d1251c985c15.html\n'
const URL_FILE = 'https://gnk-asg.hr/google3f31d1251c985c15.html'
const checks = []
const ok = (name) => { checks.push(name); console.log('  ok  ' + name) }

// 1. GET na točnu adresu: 200 i točan sadržaj, bez preusmjeravanja.
const get = await worker.fetch(new Request(URL_FILE, { method: 'GET' }), {}, {})
assert.equal(get.status, 200)
assert.equal(get.headers.get('location'), null)
assert.equal(await get.text(), EXPECTED)
assert.match(get.headers.get('content-type') || '', /text\/html/)
ok('GET .html → 200, točan redak, text/html')

// 2. HEAD: 200 i prazno tijelo.
const head = await worker.fetch(new Request(URL_FILE, { method: 'HEAD' }), {}, {})
assert.equal(head.status, 200)
assert.equal(await head.text(), '')
ok('HEAD .html → 200, prazno tijelo')

// 3. Ostale metode: 405.
const post = await worker.fetch(new Request(URL_FILE, { method: 'POST' }), {}, {})
assert.equal(post.status, 405)
assert.equal(post.headers.get('allow'), 'GET, HEAD')
ok('POST .html → 405')

// 4. Upitni niz ne mijenja putanju: i dalje datoteka.
const query = await worker.fetch(new Request(URL_FILE + '?x=1', { method: 'GET' }), {}, {})
assert.equal(query.status, 200)
assert.equal(await query.text(), EXPECTED)
ok('GET .html?x=1 → 200, točan redak')

// 5. Slične adrese i naslovnica nisu zahvaćene (prazan env: Worker smije vratiti pogrešku).
for (const other of [
  'https://gnk-asg.hr/google3f31d1251c985c15',
  'https://gnk-asg.hr/google3f31d1251c985c15.html/',
  'https://gnk-asg.hr/google3f31d1251c985c15.htm',
  'https://gnk-asg.hr/google3f31d1251c985c15.html.bak',
  'https://gnk-asg.hr/google46686328e30c759f.html',
  'https://gnk-asg.hr/',
]) {
  let intercepted = false
  try {
    const r = await worker.fetch(new Request(other, { method: 'GET' }), {}, {})
    intercepted = r.status === 200 && (await r.clone().text()) === EXPECTED
  } catch {
    intercepted = false
  }
  assert.equal(intercepted, false, other)
}
ok('slične adrese i naslovnica nisu zahvaćene')

console.log(`verification-file: ${checks.length} provjera prolazi`)

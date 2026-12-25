#!/usr/bin/env node
/**
 * BROJKE SE NE SMIJU RAZILAZITI — ista mreža, isti zbroj.
 *
 * Na mreži su istodobno stajala tri različita broja tekstova: 3.360 na
 * AKTUAL MEDIA, 4.349 na središnjoj ploči i 4.877 u arhivi. Svaki je bio
 * točan u trenutku upisa; nijedan nije bio izračunat. Čitatelj to vidi kao
 * neurednost, a tražilica kao nestabilan sadržaj.
 *
 * Test radi dvije stvari:
 *   1. provjerava da `network-counts-v1.json` odgovara stvarnim podacima
 *      (zbroj objava u `apps/region/data/*.json` i broj kanala);
 *   2. traži da nijedna javna stranica ne nosi stari broj tekstova koji se
 *      razlikuje od izračunatog (dopušten je regionalni podskup, ali mora
 *      pisati da je podskup).
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fails = [];
const check = (ok, message) => { if (!ok) fails.push(message); };

const readJSON = (path, fallback = null) => {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; }
};

const counts = readJSON(join(ROOT, 'apps/portal/data/network-counts-v1.json'));
check(Boolean(counts), 'network-counts-v1.json nedostaje — pokreni scripts/build-network-counts-v1.mjs');
if (!counts) { console.log(JSON.stringify({ ok: false, failures: fails.length })); process.exit(1); }

/* --- 1. zapis odgovara stvarnim konfiguriranim arhivima --- */
const WITHDRAWN_MANIFEST = 'withdrawn-content-v1.json';
const ID = /^[a-z0-9-]+$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MANIFEST_KEYS = ['schema', 'reason', 'publicContentExcluded', 'sourceUrlHashes', 'slugHashes', 'titleHashes'];

// Ovo je evidencija povlačenja, ne gradska arhiva. Iznimka vrijedi samo
// za točno ime i očekivani privatnosni format bez stavki javnog sadržaja.
function validWithdrawalManifest(data) {
  return Boolean(data && typeof data === 'object' && !Array.isArray(data)
    && Object.keys(data).length === MANIFEST_KEYS.length
    && MANIFEST_KEYS.every(key => Object.hasOwn(data, key))
    && data.schema === 'AKTUAL_REGION_WITHDRAWN_V1'
    && data.publicContentExcluded === true
    && typeof data.reason === 'string' && data.reason.trim()
    && ['sourceUrlHashes', 'slugHashes', 'titleHashes'].every(key =>
      Array.isArray(data[key]) && data[key].every(value => typeof value === 'string' && SHA256.test(value))));
}

function archiveInventory(config, names, load) {
  const issues = [], expected = new Set(), actual = new Map(), seen = new Set();
  if (!Array.isArray(config?.channels)) issues.push('nedostaje valjan registar regionalnih kanala');
  else for (const channel of config.channels) {
    const id = channel?.id;
    if (typeof id !== 'string' || !ID.test(id) || id === WITHDRAWN_MANIFEST.slice(0, -5)) {
      issues.push('neispravan ili rezerviran ID regionalnog kanala');
      continue;
    }
    if (expected.has(id)) issues.push(`dvostruki ID regionalnog kanala: ${id}`);
    else expected.add(id);
  }

  let manifestSeen = false;
  for (const name of names) {
    if (!name.endsWith('.json') || name.startsWith('_')) continue;
    if (name === WITHDRAWN_MANIFEST) {
      manifestSeen = true;
      if (!validWithdrawalManifest(load(name))) issues.push('nevaljana evidencija povučenog sadržaja');
      continue;
    }
    const id = name.slice(0, -5);
    if (!expected.has(id)) { issues.push(`JSON nije konfigurirani regionalni kanal: ${name}`); continue; }
    if (seen.has(id)) { issues.push(`dvostruka arhiva regionalnog kanala: ${id}`); continue; }
    seen.add(id);
    const data = load(name);
    if (!Array.isArray(data?.items)) { issues.push(`nevaljana arhiva regionalnog kanala: ${id}`); continue; }
    actual.set(id, data.items.length);
  }
  if (!manifestSeen) issues.push('nedostaje evidencija povučenog sadržaja');
  for (const id of expected) if (!seen.has(id)) issues.push(`nedostaje arhiva regionalnog kanala: ${id}`);
  return { issues, expected, actual, total: [...actual.values()].reduce((sum, n) => sum + n, 0) };
}

// Regresija semantike: privatnosna evidencija se ne računa kao grad, ali
// nepoznate datoteke, nedostaci, duplikati i nevaljana evidencija i dalje padaju.
const fakeManifest = { schema: 'AKTUAL_REGION_WITHDRAWN_V1', reason: 'sintetička provjera',
  publicContentExcluded: true, sourceUrlHashes: ['a'.repeat(64)], slugHashes: ['b'.repeat(64)], titleHashes: ['c'.repeat(64)] };
const fixture = { 'alpha.json': { items: [{}, {}] }, 'beta.json': { items: [{}] }, [WITHDRAWN_MANIFEST]: fakeManifest, '_status.json': {} };
const fakeRegistry = { channels: [{ id: 'alpha' }, { id: 'beta' }] };
const inspect = (registry = fakeRegistry, files = fixture, names = Object.keys(files)) => archiveInventory(registry, names, name => files[name]);
const passingFixture = inspect();
check(passingFixture.issues.length === 0 && passingFixture.actual.size === 2 && passingFixture.total === 3, 'regresija: ispravna evidencija ne ulazi u zbroj arhiva');
for (const [label, invalid] of [
  ['nepoznata datoteka', inspect(fakeRegistry, { ...fixture, 'orphan.json': { items: [] } })],
  ['lažna dodatna evidencija', inspect(fakeRegistry, { ...fixture, 'other-withdrawal.json': fakeManifest })],
  ['nedostaje arhiva', inspect(fakeRegistry, { 'alpha.json': fixture['alpha.json'], [WITHDRAWN_MANIFEST]: fakeManifest })],
  ['nevaljane stavke', inspect(fakeRegistry, { ...fixture, 'beta.json': { items: null } })],
  ['dvostruki ID', inspect({ channels: [...fakeRegistry.channels, { id: 'alpha' }] })],
  ['dvostruki zapis arhive', inspect(fakeRegistry, fixture, [...Object.keys(fixture), 'alpha.json'])],
  ['neispravan registar', inspect({ channels: [{ id: '../alpha' }] })],
  ['nedostaje evidencija', inspect(fakeRegistry, { 'alpha.json': fixture['alpha.json'], 'beta.json': fixture['beta.json'] })],
  ['lažne stavke u evidenciji', inspect(fakeRegistry, { ...fixture, [WITHDRAWN_MANIFEST]: { ...fakeManifest, items: [] } })],
  ['nevaljano povlačenje', inspect(fakeRegistry, { ...fixture, [WITHDRAWN_MANIFEST]: { ...fakeManifest, publicContentExcluded: false } })],
  ['nevaljan hash', inspect(fakeRegistry, { ...fixture, [WITHDRAWN_MANIFEST]: { ...fakeManifest, slugHashes: ['not-a-hash'] } })],
]) check(invalid.issues.length > 0, `regresija: mora pasti ${label}`);

const regionDir = join(ROOT, 'apps/region/data');
const config = readJSON(join(ROOT, 'apps/region/channels.json'));
const inventory = archiveInventory(config, readdirSync(regionDir), name => readJSON(join(regionDir, name)));
for (const issue of inventory.issues) check(false, issue);
const realTexts = inventory.total;
const channels = inventory.expected.size;
check(inventory.actual.size === channels, 'ne postoji valjana arhiva za svaki konfigurirani regionalni kanal');
check(counts.texts === realTexts, `zapis kaže ${counts.texts} tekstova, podaci ${realTexts}`);
check(counts.cities === channels, `zapis kaže ${counts.cities} gradova, konfigurirani kanali ${channels}`);
check(Array.isArray(counts.channels) && counts.channels.length === channels, 'po kanalu nema svih zapisa');
const recorded = new Map();
for (const row of Array.isArray(counts.channels) ? counts.channels : []) {
  if (typeof row?.id !== 'string' || !inventory.expected.has(row.id) || recorded.has(row.id)) {
    check(false, 'nepoznat ili dvostruki ID kanala u zbroju');
    continue;
  }
  check(Number.isSafeInteger(row.count) && row.count >= 0, `nevaljan broj zapisa za kanal ${row.id}`);
  recorded.set(row.id, row.count);
}
for (const [id, count] of inventory.actual) check(recorded.has(id) && recorded.get(id) === count, `zbroj ne odgovara arhivi kanala: ${id}`);
check(/^\d{4}-\d{2}-\d{2}$/.test(counts.dataDay || ''), 'nema podatkovnog dana');

/* --- 2. javne stranice ne nose stari zbroj --- */
const PAGES = [
  'apps/portal/gnk-aktual/index.html',
  'apps/portal/kanal/index.html',
  'apps/portal/izdanja/index.html',
  'apps/portal/aktual-media/index.html',
  'apps/portal/sve-stranice/index.html',
  'apps/arhiva/site/index.html',
  'apps/dnevnik/site/index.html'
];

/* Poznati stari brojevi koji su stajali uz tvrdnju "tekstova". Ako se vrate,
   test pada — ne zato što je broj ružan, nego zato što nije izračunat. */
const STALE = ['3.360', '4.349', '4.877'];
const hrTexts = Number(counts.texts).toLocaleString('hr-HR');

let scanned = 0;
for (const rel of PAGES) {
  const file = join(ROOT, rel);
  if (!existsSync(file)) continue;
  scanned += 1;
  const html = readFileSync(file, 'utf8');
  for (const stale of STALE) {
    if (stale === hrTexts) continue;
    /* Dopušteno je da se stari broj pojavi u kontekstu regionalnog podskupa
       ("zapisa u regionalnoj arhivi"), pa se gleda samo izravna tvrdnja. */
    const pattern = new RegExp(`${stale.replace('.', '\\.')}\\s*(tekstova|stories)`, 'i');
    if (pattern.test(html)) fails.push(`${rel}: stari zbroj ${stale} uz riječ "tekstova"`);
  }
}

/* --- 3. inventura i izvještaj postoje i slažu se --- */
const invent = join(ROOT, 'apps/portal/sve-stranice/index.html');
check(existsSync(invent), 'nema /sve-stranice/ — pokreni scripts/build-pages-inventory-v1.mjs');
check(existsSync(join(ROOT, 'docs/izvjestaj-inventure-v1.md')), 'nema docs/izvjestaj-inventure-v1.md');

const report = {
  version: 'AKTUAL_MEDIA_COUNTS_CONSISTENCY_V1',
  texts: counts.texts,
  cities: counts.cities,
  dataDay: counts.dataDay,
  pagesScanned: scanned,
  failures: fails.length,
  ok: fails.length === 0
};
console.log(JSON.stringify(report, null, 2));
if (fails.length) {
  console.error(fails.slice(0, 12).join('\n'));
  process.exit(1);
}

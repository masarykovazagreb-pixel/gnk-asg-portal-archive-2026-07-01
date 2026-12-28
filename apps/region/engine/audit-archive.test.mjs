import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const slug = 'zagreb-2026-10-31-example';
const item = {
  slug, title: 'Example article', date: '2026-10-31T12:00:00.000Z',
  url: 'https://example.com/article', source: 'example', sourceName: 'Example'
};

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'region-archive-audit-'));
  function put(path, content) {
    const dest = join(dir, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }
  for (const path of [
    'apps/region/engine/audit.mjs', 'apps/region/engine/lib.mjs',
    'scripts/region/recover-items-from-pages-v1.mjs'
  ]) {
    const dest = join(dir, path);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(root, path), dest);
  }
  put('apps/region/channels.json', JSON.stringify({
    channels: [{ id: 'zagreb', lang: 'hr', sources: [{ id: 'example', name: 'Example' }] }]
  }));
  put('apps/region/data/zagreb.json', JSON.stringify({ items: [] }));
  put('apps/region/data/archive/zagreb.json', JSON.stringify({ version: 1, channel: 'zagreb', items: [item] }));
  const base = 'apps/portal/kanal/zagreb/';
  function page(s) {
    put(base + 'clanak/' + s + '/index.html', '<html><head><title>Example</title>' +
      '<meta name="description" content="Example"><link rel="canonical" href="https://gnk-asg.hr/kanal/zagreb/clanak/' + s + '/">' +
      '<meta name="keywords" content="example"><meta property="og:title" content="Example">' +
      '<meta name="twitter:card" content="summary"><script type="application/ld+json">{}</script></head>' +
      '<body><h1>Example article</h1><p class="artmeta"><time datetime="' + item.date + '"></time>' +
      '<a href="' + item.url + '" rel="external noopener nofollow">Example</a></p></body></html>');
  }
  page(slug);
  put(base + 'sitemap.xml', '<urlset><loc>https://gnk-asg.hr/kanal/zagreb/clanak/' + slug + '/</loc></urlset>');
  put(base + 'feed.json', '{"items":[]}');
  return {
    dir, put, page,
    audit: () => spawnSync(process.execPath, [join(dir, 'apps/region/engine/audit.mjs')], { encoding: 'utf8' }),
    cleanup: () => rmSync(dir, { recursive: true, force: true })
  };
}

test('validated historical articles pass the regional audit', () => {
  const f = fixture();
  try {
    const result = f.audit();
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.equal(JSON.parse(result.stdout).ok, true);
  } finally { f.cleanup(); }
});

test('modified archive records fail validation', () => {
  const f = fixture();
  try {
    f.put('apps/region/data/archive/zagreb.json', JSON.stringify({
      version: 1, channel: 'zagreb', items: [{ ...item, title: 'Modified' }]
    }));
    assert.notEqual(f.audit().status, 0);
  } finally { f.cleanup(); }
});

test('unregistered articles remain audit errors', () => {
  const f = fixture();
  try {
    f.page('zagreb-unregistered');
    const result = f.audit();
    assert.notEqual(result.status, 0);
    assert.ok(JSON.parse(result.stdout).errors.some(e => e.includes('slug nije u podacima (zagreb-unregistered)')));
  } finally { f.cleanup(); }
});

test('archive records still require sitemap entries', () => {
  const f = fixture();
  try {
    f.put('apps/portal/kanal/zagreb/sitemap.xml', '<urlset><loc>https://gnk-asg.hr/kanal/zagreb/</loc></urlset>');
    const result = f.audit();
    assert.notEqual(result.status, 0);
    assert.ok(JSON.parse(result.stdout).errors.some(e => e.includes('sitemap ne sadrži ' + slug)));
  } finally { f.cleanup(); }
});

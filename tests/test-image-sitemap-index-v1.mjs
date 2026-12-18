#!/usr/bin/env node
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://gnk-asg.hr/';
const NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const HEAD = '<?xml version="1.0" encoding="UTF-8"?>';
const urlset = (rows) => HEAD + '<urlset xmlns="' + NS + '" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' + rows.join('') + '</urlset>';
const row = (path, caption = '') => '<url><loc>' + BASE + path + '</loc><image:image><image:loc>' + BASE + 'image.webp</image:loc><image:caption>' + caption + '</image:caption></image:image></url>';
const index = (names) => HEAD + '<sitemapindex xmlns="' + NS + '">' + names.map((name) => '<sitemap><loc>' + BASE + name + '</loc></sitemap>').join('') + '</sitemapindex>';
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

test('image index stays flat across split, merge, integrity checks and robots discovery', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gnk-flat-sitemaps-'));
  try {
    const portal = join(dir, 'apps', 'portal');
    mkdirSync(portal, { recursive: true });
    mkdirSync(join(portal, 'test'));
    const write = (p, value) => writeFileSync(join(portal, p), value);
    const read = (p) => readFileSync(join(portal, p), 'utf8');
    write('index.html', '<!doctype html><title>Fixture</title>');
    write('test/index.html', '<!doctype html><title>Fixture 2</title>');
    for (const script of ['scripts/prune-image-sitemap-v1.mjs', 'tests/test-sitemap-integrity-v1.mjs']) {
      mkdirSync(dirname(join(dir, script)), { recursive: true });
      copyFileSync(join(REPO, script), join(dir, script));
    }
    const run = (script) => spawnSync(process.execPath, [join(dir, script)], { encoding: 'utf8', timeout: 30000 });
    const check = () => run('tests/test-sitemap-integrity-v1.mjs');
    const prune = () => {
      const result = run('scripts/prune-image-sitemap-v1.mjs');
      assert.equal(result.status, 0, result.stderr || result.stdout);
    };
    const standard = ['sitemap.xml', ...Array.from({ length: 19 }, (_, i) => 'extra-sitemap-' + i + '.xml')];
    for (const name of standard) write(name, urlset([row('')]));
    const image = 'image-sitemap.xml';
    const oldParts = ['image-sitemap-01.xml', 'image-sitemap-02.xml'];
    const robots = 'User-agent: *\nAllow: /\nSitemap: ' + BASE + 'sitemap-index.xml\nSitemap: ' + BASE + image + '\n';
    write('robots.txt', robots);
    write(oldParts[0], urlset([row('')]));
    write(oldParts[1], urlset([row('test/')]));
    write(image, index(oldParts));
    write('sitemap-index.xml', index([...standard, image, ...oldParts]));
    const nested = check();
    assert.equal(nested.status, 1, nested.stdout);
    assert.match(nested.stdout, /ugniježđeni image-sitemap\.xml/);

    // Flat split fixture must pass, with explicit standalone discovery and every shard.
    write('sitemap-index.xml', index([...standard, ...oldParts]));
    assert.equal(check().status, 0);
    write('robots.txt', robots.replace('Sitemap: ' + BASE + image + '\n', ''));
    assert.match(check().stdout, /nije izravno u robots.txt/);
    write('robots.txt', robots);
    write('sitemap-index.xml', index([...standard, oldParts[0]]));
    assert.match(check().stdout, /mora biti izravni URL-set/);

    // Small split inputs merge to a URLSET and regain the direct image URL.
    write('sitemap-index.xml', index([...standard, ...oldParts]));
    prune();
    assert.ok(locs(read('sitemap-index.xml')).includes(BASE + image));
    assert.deepEqual(locs(read(image)).sort(), [BASE, BASE + 'test/'].sort());
    assert.ok(oldParts.every((name) => !readdirSync(portal).includes(name)));
    assert.equal(check().status, 0);

    // A genuinely oversized single URLSET splits; all page locs survive and only leaf files remain.
    const caption = 'a'.repeat(11 * 1024 * 1024);
    write(image, urlset([row('', caption), row('test/', caption)]));
    prune();
    const partUrls = locs(read(image));
    assert.equal(partUrls.length, 2);
    assert.ok(!locs(read('sitemap-index.xml')).includes(BASE + image));
    assert.ok(partUrls.every((url) => url.startsWith(BASE) && locs(read('sitemap-index.xml')).includes(url)));
    const allPages = partUrls.flatMap((url) => locs(read(url.slice(BASE.length))));
    assert.deepEqual(allPages.sort(), [BASE, BASE + 'test/'].sort());
    const verified = check();
    assert.equal(verified.status, 0, verified.stdout || verified.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

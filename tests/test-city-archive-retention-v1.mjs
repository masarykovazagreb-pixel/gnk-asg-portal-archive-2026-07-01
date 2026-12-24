#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  assertCityArchivePublishable, keepsCityArchive, readCitySitemap,
  withCityArchiveLock, writeAbsentCityArtifact, writeMergedCitySitemap
} from '../apps/region/engine/archive-additive-v1.mjs';
import { isWithdrawnItem } from '../apps/region/engine/withdrawals.mjs';

const root = mkdtempSync(join(tmpdir(), 'region-retention-'));
const header = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
const row = (base, slug) => '<url><loc>' + base + 'clanak/' + slug + '/</loc><lastmod>2026-10-23</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>';
const xml = rows => header + rows.join('\n') + '\n</urlset>\n';
const article = (title, url) => '<!doctype html><script type="application/ld+json">' + JSON.stringify({'@type':'Article', name:title, isBasedOn:url}) + '</script><h1>' + title + '</h1>';
const put = (path, data) => { mkdirSync(dirname(path), {recursive:true}); writeFileSync(path, data); };

try {
  assert.equal(keepsCityArchive('zagreb'), true);
  assert.equal(keepsCityArchive('beograd'), true);
  assert.equal(keepsCityArchive('budimpesta'), true);
  assert.equal(keepsCityArchive('sarajevo'), false);
  assert.equal(keepsCityArchive('tokio'), false);
  assert.equal(keepsCityArchive(undefined), false);

  for (const id of ['beograd', 'budimpesta', 'zagreb']) {
    const dir = join(root, id);
    const base = 'https://gnk-asg.hr/kanal/' + id + '/';
    const old = 'historic-entry';
    const active = 'active-entry';
    const incoming = 'next-entry';
    const target = slug => join(dir, 'clanak', slug, 'index.html');
    const oldHtml = article('Archived item', 'https://example.com/historic');
    const activeHtml = article('Active item', 'https://example.com/active');
    put(target(old), oldHtml);
    put(target(active), activeHtml);
    put(join(dir,'sitemap.xml'), xml([row(base, old), row(base, active)]));
    for (let pass = 0; pass < 2; pass++) {
      withCityArchiveLock(root,id,() => {
        assertCityArchivePublishable(dir,isWithdrawnItem);
        const previous = readCitySitemap(dir,base);
        assert.equal(writeAbsentCityArtifact(target(active), () => 'must not overwrite'),false);
        writeAbsentCityArtifact(target(incoming), () => article('Incoming item','https://example.com/new'));
        writeMergedCitySitemap(dir,base,previous,xml([row(base,active),row(base,incoming)]));
        assert.throws(() => withCityArchiveLock(root,id,()=>{}));
      });
      assert.equal(readFileSync(target(old),'utf8'),oldHtml);
      assert.equal(readFileSync(target(active),'utf8'),activeHtml);
      assert.equal(readFileSync(join(dir,'sitemap.xml'),'utf8'),xml([row(base,old),row(base,active),row(base,incoming)]));
    }
    assert.throws(() => assertCityArchivePublishable(dir, item => item.slug === old), /privacy maintenance/);
    const priorSitemap = readFileSync(join(dir,'sitemap.xml'),'utf8');
    assert.throws(() => writeMergedCitySitemap(dir,base,readCitySitemap(dir,base),xml([row(base,'missing-file')])),/Missing prior city sitemap target/);
    assert.equal(readFileSync(join(dir,'sitemap.xml'),'utf8'),priorSitemap);
  }
  console.log('City archive retention: 3 policies, 2 rotations each, privacy block, concurrency lock, missing sitemap target, unchanged archives and idempotent sitemap.');
} finally { rmSync(root,{recursive:true,force:true}); }

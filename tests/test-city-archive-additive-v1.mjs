import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertCityArchivePublishable, readCitySitemap, withCityArchiveLock, writeAbsentCityArtifact, writeMergedCitySitemap } from '../apps/region/engine/archive-additive-v1.mjs';
const base='https://gnk-asg.hr/kanal/zagreb/';
const xml=(...rows)=>['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',...rows,'</urlset>',''].join('\n');
const row=(route,date='2026-12-11')=>'<url><loc>'+base+route+'</loc><lastmod>'+date+'</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>';
const article=(title,source)=>'<script type="application/ld+json">'+JSON.stringify({'@graph':[{'@type':'Article',name:title,isBasedOn:source}]})+'</script><h1>'+title+'</h1>';
function fixture(fn){
 const d=mkdtempSync(join(tmpdir(),'city-additive-fixture-'));
 try {fn(d);}
 finally {rmSync(d,{recursive:true,force:true});}
}
test('add-only, earlier retention, updated date does not overwrite existing sitemap row, repeat build byte-stable',()=>fixture(d=>{
 const old=join(d,'clanak/stari/index.html'), recent=join(d,'clanak/novi/index.html');
 const oldHtml=article('Old','https://source.invalid/old'), newer=article('Recent','https://source.invalid/new');
 assert(writeAbsentCityArtifact(old,()=>oldHtml));
 const icon=join(d,'assets/favicon.svg'); assert(writeAbsentCityArtifact(icon,()=>'<svg>prior</svg>'));
 const first=row('clanak/stari/');
 writeMergedCitySitemap(d,base,readCitySitemap(d,base),xml(first));
 const frozen=readFileSync(old);
 assertCityArchivePublishable(d,()=>false);
 assert(writeAbsentCityArtifact(recent,()=>newer));
 assert.equal(writeAbsentCityArtifact(old,()=>{throw new Error('article unnecessarily re-rendered');}),false);
 assert.equal(writeAbsentCityArtifact(icon,()=>{throw new Error('icon unnecessarily re-rendered');}),false);
 const newLoc=row('clanak/novi/');
 writeMergedCitySitemap(d,base,readCitySitemap(d,base),xml(row('clanak/stari/','2026-12-12'),newLoc));
 assert.deepEqual(readFileSync(old),frozen);
 assert.equal(readFileSync(icon,'utf8'),'<svg>prior</svg>');
 assert.equal(readFileSync(join(d,'sitemap.xml'),'utf8'),xml(first,newLoc));
 // Source retention drops stari; the source-side merge still preserves it.
 writeMergedCitySitemap(d,base,readCitySitemap(d,base),xml(newLoc));
 assert.equal(readFileSync(join(d,'sitemap.xml'),'utf8'),xml(first,newLoc));
}));
test('declared withdrawal outside window blocks rather than restoring or rewriting it',()=>fixture(d=>{
 const path=join(d,'clanak/stari/index.html');
 writeAbsentCityArtifact(path,()=>article('Archived','https://source.invalid/withdrawn'));
 writeMergedCitySitemap(d,base,new Map(),xml(row('clanak/stari/')));
 assert.throws(()=>assertCityArchivePublishable(d,i=>i.url==='https://source.invalid/withdrawn'),/privacy maintenance/);
 assert.throws(()=>assertCityArchivePublishable(d,i=>i.title==='Archived'),/privacy maintenance/);
 assert.throws(()=>assertCityArchivePublishable(d,i=>i.slug==='stari'),/privacy maintenance/);
 rmSync(path);
 assert.throws(()=>readCitySitemap(d,base),/Missing prior city sitemap target/);
 assert(!existsSync(path));
}));
test('unvalidated archive metadata, invalid XML and non-local paths block',()=>fixture(d=>{
 writeAbsentCityArtifact(join(d,'clanak/stari/index.html'),()=>'<h1>Opaque archive</h1>');
 assert.throws(()=>assertCityArchivePublishable(d,()=>false),/Cannot establish/);
 writeFileSync(join(d,'sitemap.xml'),'<html/>');
 assert.throws(()=>readCitySitemap(d,base),/Unexpected city sitemap format/);
 assert.throws(()=>writeMergedCitySitemap(d,base,new Map(),xml(row('../zadar/'))),/Unexpected city sitemap destination/);
}));
test('concurrent writer fails closed and releasing the lock permits the next build',()=>fixture(d=>{
 let entered=false;
 assert.throws(()=>withCityArchiveLock(d,'zagreb',()=>withCityArchiveLock(d,'zagreb',()=>{entered=true;})),/EEXIST/);
 assert.equal(entered,false);
 assert.equal(withCityArchiveLock(d,'zagreb',()=>42),42);
}));

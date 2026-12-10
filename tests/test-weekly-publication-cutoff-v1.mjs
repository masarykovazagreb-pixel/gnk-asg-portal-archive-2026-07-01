import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const builder = fileURLToPath(new URL('../scripts/build-aktual-media-weekly-v1.mjs', import.meta.url));
const day = 864e5;
const past = new Date(Date.now() - 3*day);
const future = new Date(Date.now() + 21*day);
function monday(d){
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  m.setUTCDate(m.getUTCDate() - (m.getUTCDay() || 7) + 1);
  return m.toISOString().slice(0,10);
}
function row(name, at){
  return {title:name,url:'https://example.test/'+name,image:'https://example.test/photo.jpg',published_at:at.toISOString(),verified:true};
}
function fixture(t, rows, seedDate){
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'aktual-weekly-time-'));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const folder=path.join(cwd,'apps/portal/data');
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'news.json'),JSON.stringify(rows));
  if(seedDate){
    const curation={issue_week:monday(seedDate),items:Array.from({length:8},(_,i)=>({id:i}))};
    fs.writeFileSync(path.join(folder,'aktual-weekly-curation.json'),JSON.stringify(curation));
    fs.writeFileSync(path.join(folder,'aktual-weekly.json'),JSON.stringify({issue_week:curation.issue_week,curation_digest:createHash('sha256').update(JSON.stringify(curation)).digest('hex')}));
  }
  return (...args)=>spawnSync(process.execPath,[builder,...args],{cwd,encoding:'utf8'});
}
test('future-dated entries cannot choose a later weekly issue for a live check',t=>{
  const run=fixture(t,[row('future',future),row('published',past)],past);
  const a=run('--readiness');
  const b=run('--check');
  assert.equal(a.status,0,a.stderr);
  assert.equal(JSON.parse(a.stdout).issue_week,monday(past));
  assert.equal(JSON.parse(a.stdout).curated_count,8);
  assert.equal(b.status,0,b.stderr);
  assert.equal(JSON.parse(b.stdout).changed,false);
});
test('a week with missing curation still fails the release check',t=>{
  const a=fixture(t,[row('published',past)])('--check');
  assert.notEqual(a.status,0);
  assert.match(a.stderr,/at least 8 source-verified lifestyle items/);
});
test('a source containing only future entries still cannot produce an issue',t=>{
  const a=fixture(t,[row('future',future)],future)('--check');
  assert.notEqual(a.status,0);
  assert.match(a.stderr,/no valid source-linked items/);
});

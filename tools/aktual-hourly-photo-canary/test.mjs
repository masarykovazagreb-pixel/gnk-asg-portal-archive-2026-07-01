import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import Worker,{collect,parseAtom} from './worker.mjs';
const fallback=new URL('../rotation-preview/node_modules/miniflare/package.json',import.meta.url);
const {Miniflare,convertV4MiniflareOptions}=createRequire(process.env.MINIFLARE_PACKAGE||fallback)('miniflare');
const dir=await mkdtemp(join(tmpdir(),'aktual-photo-canary-'));
const make=()=>new Miniflare(convertV4MiniflareOptions({
 modules:true,script:'export default { fetch(){return new Response("local");} }',compatibilityDate:'2026-12-01',
 d1Databases:{NEWS_DB:'canary-fixture-only'},resourcePersistencePath:dir,host:'127.0.0.1',port:0
}));
const now=Date.now();
let mf=make();
try{
 const db=await mf.getD1Database('NEWS_DB');await db.prepare(await readFile(new URL('./schema.sql',import.meta.url),'utf8')).run();
 const get=path=>Worker.fetch(new Request('https://test.invalid'+path),{NEWS_DB:db});
 const a='/pilot/kanada/en-CA.json';
 assert.equal((await get(a)).status,503);
 // Real official feeds in an isolated runtime; no network publishes.
 const snapshots=new Map();
 for(const lang of ['eng','fra']){
  const u='https://www150.statcan.gc.ca/n1/rss/dai-quo/0-'+lang+'.atom';
  const text=execFileSync('curl',['-fsS','--max-time','15',u],{encoding:'utf8',maxBuffer:2_100_000}); snapshots.set(u,text);
  assert.ok(parseAtom(text,lang,now).length>0);
 }
 const fetcher=async url=>new Response(snapshots.get(url),{headers:{'content-type':'application/atom+xml'}});
 const payload=await collect(db,now,fetcher);
 const original=await (await get(a)).json();
 assert.ok(original.items.length>1&&original.items.every(x=>x.image.author&&x.image.license));
 assert.equal((await get('/pilot/kanada/fr-CA.json')).status,200);
 await collect(db,now+60000,fetcher);
 const unchanged=await (await get(a)).json();
 assert.equal(unchanged.changedAt,original.changedAt);
 assert.notEqual(unchanged.checkedAt,original.checkedAt);
 await assert.rejects(collect(db,now+120000,async()=>new Response('failed',{status:503})));
 assert.deepEqual(await (await get(a)).json(),unchanged);
 await collect(db,now-30000,fetcher);assert.deepEqual(await (await get(a)).json(),unchanged);
 const savedFetch=globalThis.fetch;
 let completed;
 try{
  globalThis.fetch=fetcher;
  await Worker.scheduled({scheduledTime:now+180000},{NEWS_DB:db},{waitUntil(p){completed=p}});
  assert.equal((await completed).status,'checked');
 }finally{globalThis.fetch=savedFetch}
 const expected=await (await get(a)).json();
 assert.equal(expected.changedAt,original.changedAt);
 assert.notEqual(expected.checkedAt,unchanged.checkedAt);
 assert.throws(()=>parseAtom('<!DOCTYPE feed><feed/>','eng',now),/DOCTYPE forbidden/);
 assert.equal((await Worker.fetch(new Request('https://test.invalid'+a,{method:'POST'}),{NEWS_DB:db})).status,405);
 await mf.dispose();mf=make();
 const db2=await mf.getD1Database('NEWS_DB');
 assert.deepEqual(await (await Worker.fetch(new Request('https://test.invalid'+a),{NEWS_DB:db2})).json(),expected);
 console.log(JSON.stringify({status:'passed',realFeeds:payload.editions,checks:['scheduled handler commits bilingual feed','bilingual photo gate','unchanged snapshot, new check timestamp','last good retained on upstream failure','older run cannot overwrite','no external write endpoint','D1 persistence across restart']},null,2));
}finally{await mf.dispose();await rm(dir,{recursive:true,force:true});}

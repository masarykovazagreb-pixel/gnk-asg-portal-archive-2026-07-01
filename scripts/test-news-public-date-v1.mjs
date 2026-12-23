import test from 'node:test';
import assert from 'node:assert/strict';
import { publicTimestamp, hasPublicTimestamp } from './lib/news-public-date-v1.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const cutoff=Date.parse('2026-12-23T17:20:00Z');

test('strict cutoff and source timestamps, including timezone offsets',()=>{
 assert.equal(publicTimestamp('Wed, 23 Dec 2026 16:00:00 GMT',cutoff),'2026-12-23T16:00:00.000Z');
 assert.equal(publicTimestamp('2026-12-23T18:20:00+01:00',cutoff),'2026-12-23T17:20:00.000Z');
 for(const value of ['2026-12-25T15:36:25Z','2026-12-23T17:20:00.001Z','', 'not date',null,undefined,1234])assert.equal(publicTimestamp(value,cutoff),null);
});
test('existing articles with missing, future or disagreeing dates cannot be restored by fallback',()=>{
 assert(hasPublicTimestamp({publishedAt:'2026-12-23T17:00:00Z'},cutoff));
 assert(hasPublicTimestamp({published_at:'2026-12-23T18:00:00+01:00'},cutoff));
 assert(hasPublicTimestamp({publishedAt:'2026-12-23T17:00:00Z',published_at:'2026-12-23T18:00:00+01:00'},cutoff));
 for(const item of [{},{publishedAt:'2026-12-25T15:36:25Z'},{publishedAt:'2026-12-23T17:00:00Z',published_at:'2026-12-25T15:36:25Z'},{publishedAt:'bad',published_at:'2026-12-23T17:00:00Z'},{publishedAt:'2026-12-23T17:00:00Z',published_at:'2026-12-23T16:00:00Z'}])assert(!hasPublicTimestamp(item,cutoff));
});

test('actual refresh excludes future, malformed and undated fresh, previous and archive rows without deleting historical records',()=>{
 const root=mkdtempSync(join(tmpdir(),'gnk-news-date-'));
 try{
  const path=join(root,'apps','portal','data');mkdirSync(path,{recursive:true});
  const now=Date.now(),past=new Date(now-3600000).toISOString(),future=new Date(now+48*3600000).toISOString();
  const row=(id,date)=>({id,title:'Fixture '+id,url:'https://example.test/article/'+id,image:'https://example.test/image.jpg',source:'Fixture',publishedAt:date,published_at:date});
  const previous=[row('old-valid',past),row('old-future',future),row('old-invalid','not a date'),row('old-undated',undefined)];
  const archive=[row('archive-valid',past),row('archive-future',future),row('archive-invalid','bad')];
  writeFileSync(join(path,'news.json'),JSON.stringify(previous));
  writeFileSync(join(path,'news_archive.json'),JSON.stringify({items:archive}));
  const preload=join(root,'mock-fetch.mjs');
  writeFileSync(preload,`let seq=0;globalThis.fetch=async (url,opts={})=>{
   if(opts.method==='HEAD'||opts.method==='GET')return new Response(null,{status:200,headers:{'content-type':'image/jpeg'}});
   const i=++seq,past=${JSON.stringify(past)},future=${JSON.stringify(future)};
   const make=(key,date)=>'<item><title>Fixture '+key+' '+i+'</title><link>https://example.test/'+key+'/'+i+'</link><description>'+('source description '.repeat(8))+'</description>'+(date?'<pubDate>'+date+'</pubDate>':'')+'<media:content url="https://example.test/image.jpg"/></item>';
   return new Response('<rss><channel>'+make('valid',past)+make('future',future)+make('invalid','bad')+make('undated','')+'</channel></rss>',{status:200});
  }; `);
  const script=fileURLToPath(new URL('./gnk-news-refresh.mjs',import.meta.url));
  const result=spawnSync(process.execPath,['--import',preload,script],{cwd:root,encoding:'utf8',timeout:15000});
  assert.equal(result.status,0,result.stderr+'\n'+result.stdout);
  const items=JSON.parse(readFileSync(join(path,'news.json'),'utf8'));
  const historical=JSON.parse(readFileSync(join(path,'news_archive.json'),'utf8')).items;
  const status=JSON.parse(readFileSync(join(path,'news-automation-status.json'),'utf8'));
  assert(items.length>=15);assert(items.some(x=>x.id==='old-valid'));assert(items.some(x=>x.id==='archive-valid'));
  assert(items.every(x=>hasPublicTimestamp(x,Date.parse(status.public_date_cutoff))));
  assert(!items.some(x=>/future|invalid|undated/.test(x.title)));
  for(const id of ['old-future','old-invalid','old-undated','archive-future','archive-invalid'])assert(historical.some(x=>x.id===id),id);
  assert.equal(status.previous_public_items_held_for_date,3);
  assert(status.ok);
 }finally{rmSync(root,{recursive:true,force:true})}
});

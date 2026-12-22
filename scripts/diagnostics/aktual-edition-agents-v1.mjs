#!/usr/bin/env node
// Actual per-edition diagnostic runner. No writes, deploys, AI requests or publication.
// Usage: node scripts/diagnostics/aktual-edition-agents-v1.mjs [--only=ukrajina,rusija,saudska]
// A successful HTTP/JSON check is evidence of a route, not a separate AI worker.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const ORIGIN='https://gnk-asg.hr';
const BASE=ORIGIN+'/aktual/';
const EDITION_KEY=/^[\p{L}\p{N}][\p{L}\p{N}-]{0,80}$/u;
const record=(o)=>o&&typeof o==='object'&&!Array.isArray(o);
const errorName=(e)=>e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'request-or-parse-failed';

export function inventory(value){
  if(!record(value))throw new Error('Edition inventory is not an object');
  const rows=Object.entries(value).map(([id,e])=>{
    if(!EDITION_KEY.test(id)||!record(e)||typeof e.lang!=='string'||typeof e.code!=='string'||typeof e.name!=='string')throw new Error('Malformed edition inventory');
    return {id,name:e.name,locale:e.lang,territory:e.code};
  });
  if(!rows.length)throw new Error('Empty edition inventory');
  return rows.sort((a,b)=>a.id.localeCompare(b.id,'en'));
}

async function request(fetcher,url,format) {
  try {
    const response=await fetcher(url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{accept:format==='json'?'application/json':'text/html'}});
    if(response.status!==200)return {http:response.status,reason:'non-200'};
    const type=response.headers.get('content-type')||'';
    if(!(format==='json'?type.includes('json'):type.includes('html')))return {http:200,reason:'unexpected-content-type'};
    return {http:200,body:format==='json'?await response.json():await response.text()};
  } catch(e) {return {http:null,reason:errorName(e)};}
}

export async function inspectEdition(edition,fetcher=fetch,now=Date.now()){
  const page=BASE+'?country='+encodeURIComponent(edition.id);
  const api=BASE+'api/sync/status/'+encodeURIComponent(edition.id);
  const p=await request(fetcher,page,'html');
  const s=await request(fetcher,api,'json');
  const findings=[];
  let observedLocale=null, canonical=null;
  if(!p.body||typeof p.body!=='string')findings.push('page-not-verified');
  else {
    observedLocale=p.body.match(/<html\b[^>]*\blang=["']([^"']+)["']/i)?.[1]||null;
    const link=[...p.body.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).find(x=>/\brel=["']canonical["']/i.test(x));
    canonical=link?.match(/\bhref=["']([^"']+)["']/i)?.[1]?.replaceAll('&amp;','&')||null;
    if(!observedLocale||observedLocale.toLowerCase().split('-')[0]!==edition.locale.toLowerCase().split('-')[0])findings.push('page-language-mismatch');
    if(canonical!==page)findings.push('page-canonical-not-self');
  }
  const d=s.body;
  let feeds=null;
  if(!record(d)||d.country!==edition.id||!Number.isInteger(d.sourcesOk)||!Number.isInteger(d.sourcesConfigured)||d.sourcesOk<0||d.sourcesConfigured<d.sourcesOk){
    findings.push('sync-telemetry-unverified');
  } else {
    feeds={successful:d.sourcesOk,configured:d.sourcesConfigured,lastRun:Number.isFinite(d.lastRun)?d.lastRun:null,lastSuccess:Number.isFinite(d.lastSuccess)?d.lastSuccess:null,localLanguage:typeof d.localLanguage==='string'?d.localLanguage:null};
    if(feeds.configured===0)findings.push('no-configured-feeds');
    else if(feeds.successful===0)findings.push('no-successful-feeds');
    else if(feeds.successful<feeds.configured)findings.push('partial-feeds');
    if(feeds.localLanguage!==edition.locale)findings.push('sync-language-mismatch');
    if(!feeds.lastRun||feeds.lastRun>now+5*60e3||now-feeds.lastRun>30*60e3)findings.push('sync-last-run-stale-or-invalid');
    if(!feeds.lastSuccess||feeds.lastSuccess>now+5*60e3||now-feeds.lastSuccess>24*3600e3)findings.push('no-success-in-24h');
  }
  return {agentId:'edition:'+edition.id,edition,page,observedLocale,canonical,pageHttp:p.http,syncHttp:s.http,feeds,findings,
    status:findings.length?'needs-review':'checked',runtimeEvidence:'public route and feed telemetry only; no chatbot/LLM execution verified'};
}

export async function report(fetcher=fetch,only=null,now=Date.now()){
  const c=await request(fetcher,BASE+'izdanja.json','json');
  if(!c.body)throw new Error('Live edition inventory not verified: '+(c.reason||c.http));
  const all=inventory(c.body), selected=only?all.filter(e=>only.has(e.id)):all;
  if(only&&selected.length!==only.size)throw new Error('Unknown --only edition');
  const rows=[];
  // Bounded 3-way parallelism; two sequential requests per edition; no retries.
  for(let i=0;i<selected.length;i+=3) rows.push(...await Promise.all(selected.slice(i,i+3).map(e=>inspectEdition(e,fetcher,now))));
  const counts={};
  for(const a of rows)for(const finding of a.findings)counts[finding]=(counts[finding]||0)+1;
  return {version:'AKTUAL_EDITION_DIAGNOSTICS_V1',checkedAt:new Date(now).toISOString(),
    inventoryUrl:BASE+'izdanja.json',editionLabels:all.length,uniqueTerritories:new Set(all.map(e=>e.territory)).size,
    checked:rows.length,clean:rows.filter(a=>a.status==='checked').length,findings:counts,agents:rows,
    semantics:'One logical diagnostic record per edition; no independent running chatbot claim. No automatic changes.'};
}

async function selfTest(){
 const now=1700000000000;
 const inv={ukrajina:{name:'Україна',lang:'uk',code:'UA'},gvana:{name:'Ghana',lang:'en',code:'GH'},gana:{name:'Ghana',lang:'en',code:'GH'}};
 const ok=(id)=>({country:id,sourcesOk:4,sourcesConfigured:4,lastRun:now,lastSuccess:now,localLanguage:inv[id].lang});
 const mock=async (url)=>{
  if(url===BASE+'izdanja.json')return new Response(JSON.stringify(inv),{headers:{'content-type':'application/json'}});
  if(url.startsWith(BASE+'?country=')){const k=new URL(url).searchParams.get('country');return new Response('<html lang="'+inv[k].lang+'"><link rel="canonical" href="'+url+'">',{headers:{'content-type':'text/html'}});}
  const id=url.split('/').at(-1);let data=ok(id);
  if(id==='gvana')data={...data,sourcesOk:0,lastSuccess:now-25*3600e3};
  if(id==='gana')return new Response('error',{status:503});
  return new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}});
 };
 const r=await report(mock,null,now);
 assert.equal(r.editionLabels,3);assert.equal(r.uniqueTerritories,2);assert.equal(r.clean,1);assert.equal(r.findings['no-successful-feeds'],1);assert.equal(r.findings['sync-telemetry-unverified'],1);assert.equal(r.findings['no-success-in-24h'],1);
 assert.equal((await report(mock,new Set(['ukrajina']),now)).checked,1);
 await assert.rejects(()=>report(mock,new Set(['invalid']),now),/Unknown/);
 const bad=await inspectEdition(inventory(inv)[0],async()=>new Response('no',{status:200,headers:{'content-type':'text/plain'}}),now);
 assert.ok(bad.findings.includes('page-not-verified'));assert.ok(bad.findings.includes('sync-telemetry-unverified'));
 assert.throws(()=>inventory({}),/Empty/);
 console.log('PASS: inventory, duplicate territory, full/zero/failed telemetry, freshness, selection and unexpected body');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
   if(process.argv.includes('--self-test'))await selfTest();
   else {
    const arg=process.argv.slice(2);
    if(arg.length>1||(arg.length===1&&!arg[0].startsWith('--only=')))throw new Error('Usage: [--only=edition,edition] or --self-test');
    const only=arg.length?new Set(arg[0].slice(7).split(',').filter(Boolean)):null;
    if(only&&!only.size)throw new Error('Empty --only selection');
    console.log(JSON.stringify(await report(fetch,only),null,2));
   }
 } catch(e){console.error(e.message);process.exitCode=1;}
}

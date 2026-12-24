import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
registerHooks({
 resolve(specifier,ctx,next){if(specifier==='cloudflare:workers')return{url:'data:text/javascript,export class DurableObject {}',shortCircuit:true};if(specifier.endsWith('.json'))return{url:new URL(specifier,ctx.parentURL).href,shortCircuit:true};return next(specifier,ctx)},
 load(url,ctx,next){if(url.endsWith('.json'))return{format:'module',source:'export default '+process.getBuiltinModule('fs').readFileSync(new URL(url),'utf8'),shortCircuit:true};return next(url,ctx)}
});
const {default:worker}=await import('../../worker.js');
const closed=await readFile(new URL('../../assets/limited-edition-quiz.html',import.meta.url),'utf8');
const config=JSON.parse(await readFile(new URL('../../wrangler.json',import.meta.url),'utf8'));
assert.equal(config.services.find(x=>x.binding==='LIMITED_EDITION_STATUS').service,'gnk-limited-edition-control');
assert.equal(config.services.find(x=>x.binding==='SYNC').service,'gnk-asg-aktual-v10-sync');assert.equal(config.workers_dev,false);
assert.equal(config.vars?.LIMITED_EDITION_MAILTO_MODE,undefined);assert.equal(config.vars?.LIMITED_EDITION_MAILTO_START_AT,undefined);
let assetCalls=0,statusCalls=0;
const env={ASSETS:{async fetch(req){assetCalls++;assert.equal(new URL(req.url).pathname,'/limited-edition-quiz.html');return new Response(closed)}}};
const url='https://gnk-asg.hr/aktual/limited-edition-quiz/';
const request=(e=env,method='GET',u=url)=>worker.fetch(new Request(u,{method}),e);
let r=await request(); assert.equal(r.status,200);assert.equal(await r.text(),closed);assert.match(r.headers.get('content-security-policy'),/script-src 'none'/);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
r=await request({...env,LIMITED_EDITION_STATUS:{fetch(){statusCalls++;throw Error('must not fetch while closed')}}},'GET',url+'?open=1');assert.equal(await r.text(),closed);assert.equal(statusCalls,0);
r=await request(env,'HEAD');assert.equal(r.status,200);assert.equal(await r.text(),'');assert.match(r.headers.get('content-security-policy'),/script-src 'none'/);
r=await request(env,'POST');assert.equal(r.status,405);
r=await request(env,'GET','https://fixture.invalid/aktual/limited-edition-quiz/');assert.equal(r.status,404);
const originalNow=Date.now;Date.now=()=>Date.parse('2027-01-05T12:00:00Z');
try{
 const good={campaign:'limited-edition-2027',state:'OPEN',capacity:1000,remaining:1,stockConfirmed:true,termsApproved:true,deliveryApproved:true,privacyApproved:true,receiptVerified:true,allocationReady:true,asOf:'2027-01-05T12:00:00Z'};
 const live={...env,LIMITED_EDITION_MAILTO_MODE:'approved-open-v1',LIMITED_EDITION_MAILTO_START_AT:'2027-01-02T00:00:00Z',LIMITED_EDITION_MAILTO_END_AT:'2027-01-09T00:00:00Z',LIMITED_EDITION_STATUS:{async fetch(req){statusCalls++;assert.equal(req.method,'GET');assert.equal(req.url,'https://limited-edition-status.internal/v1/opening');return Response.json(good)}}};
 r=await request(live);assert.equal(r.status,200);let html=await r.text();assert.match(html,/data-entry-mode="approved-open"/);assert.match(html,/Open email draft · you send it/);assert.match(r.headers.get('content-security-policy'),/script-src 'sha256-/);assert.equal(r.headers.get('cache-control'),'no-store');assert(!html.includes('"remaining"')&&!html.includes('GNK-INBOX'));
 r=await request({...live,LIMITED_EDITION_STATUS:{async fetch(){return Response.json({...good,state:'CLOSED',remaining:0})}}});assert.equal(await r.text(),closed);
 r=await request({...live,LIMITED_EDITION_STATUS:{async fetch(){return Response.json({...good,asOf:'2027-01-05T11:57:00Z'})}}});assert.equal(await r.text(),closed);
 r=await request({...live,LIMITED_EDITION_STATUS:{async fetch(){throw Error('synthetic unavailable')}}});assert.equal(await r.text(),closed);
 const before=statusCalls;Date.now=()=>Date.parse('2027-01-09T00:00:00Z');r=await request(live);assert.equal(await r.text(),closed);assert.equal(statusCalls,before);
}finally{Date.now=originalNow;}
console.log('PASS actual quiz Worker GET/HEAD/POST, explicit private service call, default/query/missing/closed/stale/error/expiry fail-closed, CSP/no-store, no public reference/count or mail');

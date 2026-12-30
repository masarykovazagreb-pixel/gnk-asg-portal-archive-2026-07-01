import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const original=execFileSync('git',['show','db30e0a69420fd906f452fc3ce432c4f3e9c0d8b:aktual-v10-edge/worker.js'],{encoding:'utf8'}), patched=read('./worker.js'), module=read('./city-editions.mjs'), pages=JSON.parse(read('./pages.json')), home=read('./assets/pages/0.html'), sarajevo=read('./assets/pages/242.html')
const knownRegional='/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/'
const row={url:knownRegional,front:true,portal:'Aktual Media',country:'bih',lang:'bs',type:'Analiza',title:'RS turizam',date:'2020-12-28T10:23:15Z'}
class MockRewriter{handlers=[];on(selector,handler){this.handlers.push([selector,handler]);return this}transform(response){return response}}
const context=vm.createContext({URL,URLSearchParams,Request,Response,Headers,Date,JSON,AbortSignal,AbortController,setTimeout,clearTimeout,console,HTMLRewriter:MockRewriter});
async function load(src){
 const mocks={
 './radio-app.mjs':{manifestPath:'/aktual/radioaktual/manifest.webmanifest',radioManifest:{},ui:''},
 './world.js':{oldPhotos:[],selectDesk:()=>[],rail:()=>'',mix:()=>[],answer:()=>{},forecast:()=>{},cityInfo:()=>({city:'Sarajevo',tz:'Europe/Sarajevo'}),english:()=>false,enPage:()=>{}},
 './capitals.json':{default:{hrvatska:[],bih:[]}},
 './press.js':{authorize:()=>{},sections:{},Press:class{}},
 './display.js':{article:()=>{},photoPage:()=>{},block:()=>'',expand:()=>{}},
 './editorial.json':{default:[]},'./indexnow.json':{default:{}}, './opinion.js':{cards:()=>[],render:()=>{},syndicate:()=>{}},
 './pages.json':{default:pages}, './geo.json':{default:{}},'./assets/izdanja.json':{default:{hrvatska:{},bih:{}}},
 './edition-promo.js':{editionPromo:()=>''}};
 const main=new vm.SourceTextModule(src,{context,identifier:'worker.js'});
 const city=new vm.SourceTextModule(module,{context,identifier:'city-editions.mjs'});
 await main.link(async x=>x==='./city-editions.mjs'?city:new vm.SyntheticModule(Object.keys(mocks[x]),function(){for(const [k,v] of Object.entries(mocks[x]))this.setExport(k,v)},{context,identifier:x}));
 await main.evaluate();return main.namespace.default;
}
const old=await load(original),next=await load(patched)
let fetched=[], syncCalls=[];
const fixture=(fail=false)=>({PRESS:{getByName:()=>({list:async()=>{if(fail)throw Error('offline');return [row]}})},SYNC:{fetch:async u=>{syncCalls.push(u);const now=Date.now();return Response.json({country:'bih',sourcesOk:1,lastRun:now,lastSuccess:now,stats:[{language:'bs',ok:true,lastSuccess:now}],items:[{country:'bih',city:'banja-luka',cityScope:'national',image:null,sourceId:'https://www.akta.ba/rss',sourceUrl:'https://www.akta.ba',language:'bs',category:'biznis',link:'https://www.akta.ba/123',date:new Date(now).toISOString(),title:'PRIVATE TITLE'}]})}},ASSETS:{fetch:async r=>{const p=new URL(r.url).pathname;fetched.push(p);return new Response(p==='/pages/0.html'?home:p==='/pages/242.html'?sarajevo:'fixture',{status:200})}}})
const request=(worker,path,method='GET',env=fixture())=>worker.fetch(new Request('https://gnk-asg.hr'+path,{method}),env)
assert.equal((await request(old,'/aktual/?city=banja-luka')).status,404)
const city=await request(next,'/aktual/?city=banja-luka'), html=await city.text()
assert.equal(city.status,200);assert.equal(city.headers.get('x-aktual-source'),'d055b2b7fe15b4e390c185122217e8814073edc0')
assert.match(html,/<h1>Banja Luka<\/h1>/);assert.match(html,/RS turizam/);assert.match(html,/Lokalni izvori · Banja Luka/);assert.match(html,/Lokalne poveznice čekaju potvrdu opsega i prava izvora/);assert.doesNotMatch(html,/PRIVATE TITLE|https:\/\/www.akta.ba\/123/);assert.equal(syncCalls[0],'https://gnk-asg.hr/aktual/api/sync/news/bih');assert.match(html,/podaci se ne odnose posebno na Banju Luku/);assert.match(html,/https:\/\/gnk-asg.hr\/aktual\/\?city=banja-luka/)
const head=await request(next,'/aktual/?city=banja-luka','HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'')
assert.equal((await request(next,'/aktual/?city=banja-luka','POST')).status,405);assert.equal((await request(next,'/aktual/?city=unknown')).status,404)
const noData=await request(next,'/aktual/?city=banja-luka','GET',fixture(true));assert.equal(noData.status,200);assert.match(await noData.text(),/Nema dostupnih potvrđenih regionalnih priloga/)
assert.equal((await request(next,'/aktual/?city=sarajevo')).status,200)
assert.ok(fetched.includes('/pages/242.html'))
assert.equal((await request(next,'/aktual/')).status,200)
assert.ok(fetched.includes('/pages/0.html'))
assert.equal((await request(next,'/aktual/?country=bih')).status,200)
assert.ok(fetched.includes('/pages/39.html'))
assert.equal((await request(next,'/aktual/?city=banja-luka&country=bih')).status,200)
assert.equal(fetched.at(-1),'/pages/39.html')
assert.equal((await request(next,'/aktual/desk-v3.css')).status,200)
assert.ok(fetched.includes('/desk-v3.css'))
console.log('PASS actual Worker fetch() routing and source status; baseline 404, candidate GET and HEAD 200, POST 405, unknown 404, fallback on data error, existing Sarajevo/root/BiH/assets unaffected. HTMLRewriter mocked, not a real workerd browser hydration test.');

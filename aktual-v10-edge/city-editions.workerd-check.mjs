import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const req=createRequire(import.meta.url)
const dep=process.env.CITY_TEST_DEPS
const depRequire=name=>req(dep?dep+'/'+name:name)
const {build}=depRequire('esbuild'),{Miniflare,convertV4MiniflareOptions}=depRequire('miniflare')
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const worker=read('./worker.js'), city=read('./city-editions.mjs'), pages=JSON.parse(read('./pages.json')), home=read('./assets/pages/0.html'), sara=read('./assets/pages/242.html')
const rs='/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/'
const row={url:rs,front:true,portal:'Aktual Media',country:'bih',lang:'bs',type:'Analiza',title:'RS turizam',date:'2020-12-28T10:23:15Z'}
const js=(name,value)=>'export const '+name+'='+JSON.stringify(value)+';'
const dj=x=>'export default '+JSON.stringify(x)+';'
const sourceMap={
 'worker.js':worker,'city-editions.mjs':city,'pages.json':dj(pages),
 'radio-app.mjs':js('manifestPath','/aktual/radioaktual/manifest.webmanifest')+js('radioManifest',{})+js('ui',''),
 'world.js':"export const oldPhotos=[];export const selectDesk=()=>[],rail=()=>'',mix=()=>[],answer=()=>{},forecast=()=>{},cityInfo=()=>({city:'Sarajevo',tz:'Europe/Sarajevo'}),english=()=>false,enPage=()=>{};",
 'capitals.json':dj({hrvatska:[],bih:[]}),
 'press.js':"import {DurableObject} from 'cloudflare:workers';export const authorize=()=>false,sections={};export class Press extends DurableObject{async list(){return "+JSON.stringify([row])+"}}",
 'display.js':"export const article=()=>{},photoPage=()=>{},block=()=>'',expand=()=>{};",
 'editorial.json':dj([]),'indexnow.json':dj({}),'opinion.js':"export const cards=()=>[],render=()=>{},syndicate=()=>{};",'geo.json':dj({}),
 'assets/izdanja.json':dj({hrvatska:{},bih:{}}),'edition-promo.js':"export const editionPromo=()=>'';"
}
const bundle=(await build({entryPoints:['worker.js'],bundle:true,format:'esm',platform:'neutral',write:false,external:['cloudflare:workers'],plugins:[{name:'fixture-modules',setup(b){
 b.onResolve({filter:/.*/},args=>args.path==='cloudflare:workers'?{path:args.path,external:true}:{path:args.path.replace(/^\.\//,''),namespace:'fixture'})
 b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:sourceMap[args.path]||(()=>{throw Error('missing fixture '+args.path)})(),loader:'js'}))
}}]})).outputFiles[0].text
const assetScript="const home="+JSON.stringify(home)+",sara="+JSON.stringify(sara)+";export default {fetch(r){const p=new URL(r.url).pathname;const body=p==='/pages/0.html'?home:p==='/pages/242.html'?sara:p==='/pages/39.html'?'<html><head><title>BiH fixture</title></head><body><h1>BiH fixture</h1></body></html>':p==='/desk-v3.css'?'.am-own{color:red}':null;return new Response(body,{status:body===null?404:200,headers:{'content-type':p.endsWith('.css')?'text/css':'text/html'}})}}"
const syncScript="export default {fetch(r){if(r.url!=='https://gnk-asg.hr/aktual/api/sync/news/bih')throw Error('unexpected path');const now=Date.now();return Response.json({country:'bih',sourcesOk:1,lastRun:now,lastSuccess:now,stats:[{language:'bs',ok:true,lastSuccess:now}],items:[{country:'bih',city:'banja-luka',cityScope:'national',image:null,sourceId:'https://www.akta.ba/rss',sourceUrl:'https://www.akta.ba',language:'bs',category:'biznis',link:'https://www.akta.ba/123',date:new Date(now).toISOString(),title:'PRIVATE TITLE'}]})}}"
const mf=new Miniflare(convertV4MiniflareOptions({workers:[
 {name:'edge',modules:true,script:bundle,compatibilityDate:'2026-12-01',durableObjects:{PRESS:{className:'Press',useSQLite:true}},serviceBindings:{ASSETS:'assets',SYNC:'sync'},outboundService:{name:'deny-network'}},
 {name:'assets',modules:true,script:assetScript,compatibilityDate:'2026-12-01',outboundService:{name:'deny-network'}},
 {name:'sync',modules:true,script:syncScript,compatibilityDate:'2026-12-01',outboundService:{name:'deny-network'}},
 {name:'deny-network',modules:true,script:'export default {fetch(){throw Error("unexpected outbound network request")}}',compatibilityDate:'2026-12-01'}
]}))
const get=(p,method='GET')=>mf.dispatchFetch('https://gnk-asg.hr'+p,{method})
try{
 const c=await get('/aktual/?city=banja-luka');const ch=await c.text()
 assert.equal(c.status,200);assert.equal(c.headers.get('x-aktual-source'),'d055b2b7fe15b4e390c185122217e8814073edc0')
 assert.match(ch,/<h1>Banja Luka<\/h1>/);assert.match(ch,/<link rel="canonical" href="https:\/\/gnk-asg.hr\/aktual\/\?city=banja-luka"/)
 assert.match(ch,/RS turizam/);assert.match(ch,/Lokalne poveznice čekaju potvrdu opsega i prava izvora/)
 assert.match(ch,/https:\/\/www.banjaluka.rs.ba\//);assert.match(ch,/https:\/\/www.cbbh.ba\//)
 assert.equal((ch.match(/<a[^>]+aria-current="page"/g)||[]).length,1);assert.doesNotMatch(ch,/PRIVATE TITLE|https:\/\/www.akta.ba\/123/)
 const h=await get('/aktual/?city=banja-luka','HEAD');assert.equal(h.status,200);assert.equal(await h.text(),'')
 assert.equal((await get('/aktual/?city=unknown')).status,404);assert.equal((await get('/aktual/?city=banja-luka','POST')).status,405)
 for(const route of ['/aktual/','/aktual/?city=sarajevo','/aktual/?country=bih']){
  const r=await get(route);const t=await r.text();assert.equal(r.status,200)
  assert.match(t,/data-am-city-nav/);assert.match(t,/<a href="\/aktual\/\?city=banja-luka">Banja Luka<\/a>/)
  assert.match(t,/<style>\.am-city-nav/)
  if(route.includes('sarajevo'))assert.match(t,/<a href="\/aktual\/\?city=sarajevo" aria-current="page">Sarajevo<\/a>/)
 }
 console.log('PASS actual Miniflare workerd + real HTMLRewriter: city GET/HEAD, canonical, original scoped regional content, source-review gate, directory, unknown 404, POST 405, root/Sarajevo/BiH navigation; dependency bindings are synthetic, outbound network denied.')
}finally{await mf.dispose()}

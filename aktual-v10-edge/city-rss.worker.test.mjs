import vm from 'node:vm'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const context=vm.createContext({URL,URLSearchParams,Request,Response,Headers,Date,JSON,AbortSignal,AbortController,setTimeout,clearTimeout,console})
const stubs={
 './radio-app.mjs':{manifestPath:'',radioManifest:{},ui:''},
 './world.js':{oldPhotos:[],selectDesk:()=>[],rail:()=>'',mix:()=>[],answer:()=>{},forecast:()=>{},cityInfo:()=>({}),english:()=>false,enPage:()=>{}},
 './capitals.json':{default:{hrvatska:[],bih:[]}},
 './press.js':{authorize:()=>{},sections:{},Press:class{}},
 './display.js':{article:()=>{},photoPage:()=>{},block:()=>'',expand:()=>{}},
 './editorial.json':{default:[]},'./indexnow.json':{default:{}},'./opinion.js':{cards:()=>[],render:()=>{},syndicate:()=>{}},
 './pages.json':{default:{}},'./geo.json':{default:{}},'./assets/izdanja.json':{default:{}},
 './edition-promo.js':{editionPromo:()=>''}
}
const modules=new Map()
for(const name of ['./city-editions.mjs','./city-rss.mjs'])modules.set(name,new vm.SourceTextModule(read(name),{context,identifier:name}))
const main=new vm.SourceTextModule(read('./worker.js'),{context,identifier:'worker.js'})
await main.link(async name=>{
 if(modules.has(name))return modules.get(name)
 const values=stubs[name]
 if(!values)throw Error('Missing stub '+name)
 return new vm.SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v)},{context,identifier:name})
})
await main.evaluate()
const now=Date.now(), item={country:'bih',city:'banja-luka',title:'Banja Luka & test',link:'https://example.org/a',sourceUrl:'https://example.org',sourceName:'Izvor',date:new Date(now-1000).toISOString()}
const env={PRESS:{getByName:()=>({list:async()=>[]})},SYNC:{fetch:async()=>Response.json({country:'bih',lastRun:now,items:[item]})}}
const get=(path,method='GET',bindings=env)=>main.namespace.default.fetch(new Request('https://gnk-asg.hr'+path,{method}),bindings)
const page=await get('/aktual/?city=banja-luka'), html=await page.text()
assert.equal(page.status,200);assert.match(html,/Izvori iz Banje Luke/);assert.match(html,/Banja Luka &amp; test/);assert.match(html,/noindex,follow/)
const rss=await get('/aktual/api/rss/city/banja-luka')
assert.equal(rss.status,200);assert.match(rss.headers.get('content-type'),/rss\+xml/);assert.match(await rss.text(),/<source url="https:\/\/example.org">Izvor<\/source>/)
assert.equal((await get('/aktual/api/rss/city/banja-luka','HEAD')).status,200)
assert.equal((await get('/aktual/api/rss/city/banja-luka','POST')).status,405)
assert.equal((await get('/aktual/api/rss/city/banja-luka','GET',{...env,SYNC:{fetch:async()=>{throw Error('offline')}}})).status,503)
console.log('PASS Worker city page, RSS GET/HEAD, POST rejection and upstream failure')

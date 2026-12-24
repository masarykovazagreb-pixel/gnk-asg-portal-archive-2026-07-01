import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {registerHooks} from 'node:module'
import {MARKETS,START,EXPIRES,TV,RADIO,route,eligible,selectRotation,renderRotation} from './edition-rotation.js'
import {prepareGlobalRotation,selectGlobalRotation} from './global-edition-rotation.js'
const day=86400000
const pages=JSON.parse(await readFile(new URL('./pages.json',import.meta.url)))
const editions=JSON.parse(await readFile(new URL('./assets/izdanja.json',import.meta.url)))
const tvRow={url:TV,lang:'en',country:'hrvatska',type:'Priopćenje',route:'tehnologija',section:'Tehnologija',date:'2026-12-20T14:00:00Z',title:'TV plans',front:true,images:[{path:'/fixture.webp'}]}
const giftRow={url:'/aktual/priopcenja/gnk-asg-limited-edition-2027-one-global-allocation-of-1-000-complimentar-74e79f838c3d/',title:'Gift guide',type:'Priopćenje',lang:'en',country:'sad',route:'biznis',section:'Gospodarstvo',date:'2026-12-24T08:30:00Z',front:true,images:[{path:'/fixture.webp'}]}
const rows=[tvRow,giftRow]
const select=(target,n=0,more={})=>selectRotation({target,pages,editions,rows,now:START+n*day,...more})
assert.equal(select('hrvatska').source,'sad')
assert.equal(select('sad').source,'hrvatska')
assert.equal(select('egipat').source,'srbija')
assert.equal(select('srbija').source,'egipat')
assert.equal(select('hrvatska').href,TV)
assert.equal(select('sad').href,RADIO)
assert.equal(select('japan').lang,'ja')
assert.equal(select('hrvatska',0,{existingPromo:true}).href,route('sad'))
assert.equal(eligible(select('hrvatska'),{now:START,pages,editions,rows,existingPromo:true}),false)
for(const target of MARKETS)for(let d=0;d<14;d++){const x=select(target,d,{existingPromo:true});assert.equal(x.type,'edition');if(d)assert.notEqual(x.creativeId,select(target,d-1,{existingPromo:true}).creativeId)}
let checks=0
for(let d=0;d<35;d++){
 const selected=MARKETS.map(t=>select(t,d))
 assert.equal(new Set(selected.map(x=>x.source)).size,8)
 assert.equal(new Set(selected.map(x=>x.target)).size,8)
 for(const x of selected){
  checks++
  assert.notEqual(x.source,x.target)
  assert.ok(eligible(x,{now:START+d*day,pages,editions,rows}))
  if(d){assert.notEqual(x.creativeId,select(x.target,d-1).creativeId);assert.notEqual(x.type,select(x.target,d-1).type);assert.notEqual(x.source,select(x.target,d-1).source)}
  const html=renderRotation({target:x.target,now:START+d*day,pages,editions,rows})
  assert.match(html,new RegExp('data-creative="'+x.creativeId+'"'))
  assert.match(html,new RegExp('data-target="'+x.target+'"'))
  assert.equal((html.match(/<a /g)||[]).length,1)
  assert.doesNotMatch(html,/<script|<iframe|<img|<form|<input|javascript:|https:\/\//)
  assert.match(html,/class="am-global-rotation"/)
  if(x.lang==='ar')assert.match(html,/dir="rtl"/)
 }
}
for(const t of MARKETS){
 for(let week=0;week<5;week++)assert.equal(new Set(Array.from({length:7},(_,i)=>select(t,week*7+i).source)).size,7)
 const full=Array.from({length:21},(_,i)=>select(t,i))
 assert.equal(new Set(full.map(x=>x.creativeId)).size,21)
}
assert.equal(select('hrvatska',0,{now:START-1}),null)
assert.ok(select('hrvatska',0,{now:START}))
assert.ok(select('hrvatska',0,{now:START+day-1}))
assert.equal(select('hrvatska',0,{now:START+day-1}).day,0)
assert.equal(select('hrvatska',1).day,1)
assert.ok(select('hrvatska',0,{now:EXPIRES-1}))
assert.equal(select('hrvatska',0,{now:EXPIRES}),null)
for(const target of ['__proto__','no-such-country','',null,'francuska'])assert.equal(select(target),null)
assert.equal(select('hrvatska',0,{lang:'en'}).lang,'en')
assert.equal(select('egipat',0,{lang:'sr'}).lang,'ar')
assert.equal(select('hrvatska',0,{rows:[]}).type,'edition')
assert.equal(select('hrvatska',0,{rows:[{...tvRow,hidden:1}]}).type,'edition')
assert.equal(select('hrvatska',0,{rows:[{...tvRow,date:'2027-12-20T14:00:00Z'}]}).type,'edition')
assert.equal(select('hrvatska',0,{rows:[{...tvRow,type:'Vijest'}]}).type,'edition')
assert.equal(select('hrvatska',0,{rows:[{...tvRow,lang:'hr'}]}).type,'edition')
const clipped={...pages};delete clipped[route('sad')]
assert.equal(select('hrvatska',0,{pages:clipped}),null)
const noRadio={...pages};delete noRadio[RADIO]
assert.equal(select('sad',0,{pages:noRadio}).type,'edition')
const sample=select('hrvatska'),inputs={now:START,pages,editions,rows}
for(const altered of [
 {...sample,rights:{...sample.rights,kind:'third-party'}},
 {...sample,rights:{...sample.rights,kind:'third-party',status:'approved',permission:'self-declared'}},
 {...sample,rights:{...sample.rights,status:'pending'}},
 {...sample,rights:{...sample.rights,reference:'unknown'}},
 {...sample,href:'https://example.com/ad'},
 {...sample,href:'javascript:alert(1)'},
 {...sample,source:sample.target},
 {...sample,target:'no-such-country'},
 {...sample,validUntil:START},
 {...sample,validFrom:START+1},
 {...sample,lang:'fr'},
])assert.equal(eligible(altered,inputs),false)
console.log('PASS '+checks+' daily pilot assignments, 21 unique combinations / target; expiry, Zagreb boundary, rights, invalid routes, fallback and injection tests')
// Exercise the real cloned worker.fetch with simulated Cloudflare bindings; fixture-only clock.
registerHooks({
 resolve(specifier,ctx,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export class DurableObject {}',shortCircuit:true};if(specifier.endsWith('.json'))return {url:new URL(specifier,ctx.parentURL).href,shortCircuit:true};return next(specifier,ctx)},
 load(url,ctx,next){if(url.endsWith('.json')){const {readFileSync}=process.getBuiltinModule('fs');return {format:'module',source:'export default '+readFileSync(new URL(url),'utf8'),shortCircuit:true}}return next(url,ctx)}
})
globalThis.HTMLRewriter=class{
 constructor(){this.handlers=[]}
 on(selector,handler){this.handlers.push([selector,handler]);return this}
 transform(r){const handlers=this.handlers;const stream=new TransformStream();(async()=>{let html=await r.text();for(const [selector,h] of handlers){if(!['head','body'].includes(selector))continue;h.element({append(t){html=html.replace('</'+selector+'>',()=>t+'</'+selector+'>')}})};const w=stream.writable.getWriter();await w.write(new TextEncoder().encode(html));await w.close()})().catch(err=>stream.writable.abort(err));return new Response(stream.readable,{status:r.status,headers:r.headers})}
}
const {default:worker}=await import('./worker.js')
const plan=prepareGlobalRotation(editions,pages)
assert.ok(plan)
const routes=Object.keys(pages).filter(x=>x.startsWith('/aktual/?country='))
assert.equal(routes.length,201)
let calls=0,assetStatus=200,visible=rows
const env={PRESS:{getByName(){return {async list(){calls++;return visible}}}},ASSETS:{async fetch(req){return new Response('<html><head><title>Fixture</title></head><body><main>Existing body</main></body></html>',{status:assetStatus})}}}
Date.now=()=>START
async function request(path,method='GET'){const res=await worker.fetch(new Request('https://gnk-asg.hr'+path,{method}),env);return [res,await res.text()]}
for(const path of [...routes,'/aktual/']){
 const before=calls
 const [res,html]=await request(path)
 assert.equal(res.status,200,path)
 assert.equal(calls-before,1,path)
 const slug=new URL(path,'https://gnk-asg.hr').searchParams.get('country')
 const cards=[...html.matchAll(/<aside class="am-global-rotation"[\s\S]*?<\/aside>/g)]
 assert.equal(cards.length,Object.hasOwn(editions,slug)?1:0,path)
 assert.equal((html.match(/<aside class="am-edition-promo"/g)||[]).length,1,path)
 assert.match(html,/<main>Existing body<\/main>/)
 if(cards.length){
  const x=selectGlobalRotation({plan,target:slug,now:START,rows,existingPromo:true})
  assert.match(cards[0][0],new RegExp('data-target="'+slug+'"'))
  assert.ok(cards[0][0].includes('href="'+x.href+'"'))
  assert.doesNotMatch(cards[0][0],/limited-edition|radioaktual|three-adria-aktual-tv/)
 }
}
for(const path of ['/aktual/biznis','/aktual/radioaktual','/aktual/?country=__proto__','/aktual/?country=no-such-country']){
 const [,html]=await request(path);assert.doesNotMatch(html,/am-global-rotation/,path)
}
let [,html]=await request('/aktual/?country=egipat&lang=en')
assert.match(html,/<aside class="am-global-rotation" lang="en" dir="ltr"/)
visible=[tvRow]
;[,html]=await request('/aktual/?country=hrvatska')
assert.match(html,/data-creative="owned-US-tv"/)
assert.doesNotMatch(html,/am-edition-promo/)
visible=[]
;[,html]=await request('/aktual/?country=hrvatska')
assert.match(html,/data-creative="owned-US-edition"/)
Date.now=()=>EXPIRES
;[,html]=await request('/aktual/?country=hrvatska')
assert.doesNotMatch(html,/am-global-rotation/)
Date.now=()=>START
const [head,headBody]=await request('/aktual/?country=hrvatska','HEAD')
assert.equal(head.status,200);assert.equal(headBody,'')
assetStatus=404
const [invalid,invalidBody]=await request('/aktual/?country=hrvatska')
assert.equal(invalid.status,404);assert.doesNotMatch(invalidBody,/am-global-rotation/)
console.log('PASS 202/202 central + edition worker.fetch routes; all 201 edition keys, central unchanged; prior gift, desk, HEAD, absent data and error status preserved')

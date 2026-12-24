import assert from 'node:assert/strict'
import fs from 'node:fs'
import {START,EXPIRES,TV,RADIO,hasRotationCopy,renderOwnedRecord} from './edition-rotation.js'
import {prepareGlobalRotation,selectGlobalRotation,renderGlobalRotation} from './global-edition-rotation.js'
const editions=JSON.parse(fs.readFileSync(new URL('./assets/izdanja.json',import.meta.url),'utf8')),pages=JSON.parse(fs.readFileSync(new URL('./pages.json',import.meta.url),'utf8'))
const plan=prepareGlobalRotation(editions,pages)
assert.ok(plan);assert.equal(plan.editionCount,201);assert.equal(plan.territoryCount,200)
const keys=Object.keys(editions), distinct=[...new Map(keys.map(k=>[editions[k].code,k])).values()]
assert.equal(distinct.length,200)
const first={hrvatska:'sad',sad:'hrvatska',srbija:'egipat',egipat:'srbija',njemacka:'italija',italija:'njemacka',brazil:'japan',japan:'brazil'}
for(const [target,source] of Object.entries(first))assert.equal(plan.assignment(target,0).source,source)
const seen=new Map(distinct.map(k=>[editions[k].code,new Set()]))
let total=0,parityChecks=0
const destinations=new Map()
for(let d=0;d<199;d++){
 const daySources=new Set()
 for(const target of distinct){
  const a=plan.assignment(target,d)
  assert.notEqual(a.sourceCode,a.targetCode)
  assert.ok(!daySources.has(a.sourceCode))
  daySources.add(a.sourceCode);seen.get(a.targetCode).add(a.sourceCode)
 }
 assert.equal(daySources.size,200)
 for(const target of keys){
  const a=plan.assignment(target,d);total++
  assert.notEqual(a.sourceCode,a.targetCode)
  assert.equal(a.target,target)
  assert.ok(Object.hasOwn(pages,'/aktual/?country='+a.source))
  for(const type of ['tv','radio','edition']){
   const c=plan.creative(a.sourceCode,type);assert.ok(Object.isFrozen(c));parityChecks++
   assert.equal(c.source,a.source);assert.equal(c.type,type)
   if(destinations.has(c.creativeId))assert.equal(c.originalDestination,destinations.get(c.creativeId))
   else destinations.set(c.creativeId,c.originalDestination)
   assert.equal(c.originalDestination,type==='tv'?TV:type==='radio'?RADIO:'/aktual/?country='+encodeURIComponent(a.source))
  }
  if(d)assert.notEqual(a.sourceCode,plan.assignment(target,d-1).sourceCode)
 }
 const a=plan.assignment('gana',d),b=plan.assignment('gvana',d)
 assert.equal(a.source,b.source);assert.equal(a.placementId,b.placementId)
 assert.notEqual(a.sourceCode,'GH')
}
assert.equal(destinations.size,600)
assert.equal(parityChecks,119997)
for(const [code,sources] of seen){assert.equal(sources.size,199,code);assert.ok(!sources.has(code))}
assert.equal(plan.assignment('hrvatska',199).source,plan.assignment('hrvatska',0).source)
assert.notEqual(plan.assignment('hrvatska',199).source,plan.assignment('hrvatska',198).source)
const marsh=Array.from({length:199},(_,i)=>plan.assignment('sad',i)).find(x=>x.source==='maršalovi')
assert.ok(marsh)
const rows=[{url:TV,lang:'en',type:'Priopćenje',date:'2026-12-20T14:00:00Z'}]
const input={plan,now:START,rows}
const sel=(target,extras={})=>selectGlobalRotation({...input,target,...extras})
assert.equal(sel('hrvatska').href,TV)
assert.equal(sel('sad').href,RADIO)
assert.equal(sel('hrvatska',{existingPromo:true}).href,'/aktual/?country=sad')
assert.equal(sel('slovenija',{existingPromo:true}).lang,'en')
assert.equal(sel('slovenija',{existingPromo:true}).fallbackReason,'local-language-not-approved')
assert.equal(sel('slovenija',{existingPromo:true,lang:'en'}).fallbackReason,null)
assert.equal(sel('egipat').lang,'ar')
assert.equal(sel('egipat',{lang:'en'}).lang,'en')
const fallback=renderGlobalRotation({...input,target:'slovenija',existingPromo:true})
assert.match(fallback,/lang="en".*data-requested-lang="sl" data-language-fallback="en"/)
assert.match(fallback,/English promotion/)
assert.match(renderGlobalRotation({...input,target:'egipat'}),/lang="ar" dir="rtl"/)
const m=sel('sad',{existingPromo:true,now:START+marsh.day*86400000})
if(m){assert.equal(m.href,'/aktual/?country=mar%C5%A1alovi')}
for(let d=0;d<35;d++){
 for(const target of keys){
  const a=sel(target,{existingPromo:true,now:START+d*86400000})
  assert.ok(a);assert.equal(a.type,'edition')
  assert.ok(a.href.startsWith('/aktual/?country='))
  assert.equal(a.href,a.originalDestination);assert.ok(Object.isFrozen(a))
  const english=sel(target,{existingPromo:true,now:START+d*86400000,lang:'en'})
  assert.equal(english.href,a.href);assert.equal(english.creativeId,a.creativeId)
  assert.equal(a.rights.kind,'owned')
  assert.equal(a.lang,hasRotationCopy(editions[target].lang)?editions[target].lang:'en')
  assert.notEqual(a.sourceCode,a.targetCode)
 }
 const g=sel('gana',{existingPromo:true,now:START+d*86400000}),v=sel('gvana',{existingPromo:true,now:START+d*86400000})
 assert.equal(g.creativeId,v.creativeId);assert.equal(g.href,v.href);assert.equal(g.placementId,v.placementId)
}
assert.equal(sel('hrvatska',{rows:[]}).type,'edition')
assert.equal(sel('hrvatska',{rows:[{...rows[0],hidden:1}]}).type,'edition')
assert.equal(sel('hrvatska',{rows:[{...rows[0],date:'2027-12-20T14:00:00Z'}]}).type,'edition')
assert.equal(sel('hrvatska',{now:START-1}),null);assert.equal(sel('hrvatska',{now:EXPIRES}),null)
assert.ok(sel('hrvatska',{now:EXPIRES-1}))
for(const target of ['__proto__','no-such-country',null])assert.equal(sel(target),null)
assert.equal(plan.assignment('sad',-1),null)
const missing={...pages};delete missing['/aktual/?country=gana']
assert.equal(prepareGlobalRotation(editions,missing),null)
assert.equal(prepareGlobalRotation({...editions,gvana:{...editions.gvana,lang:'fr'}},pages),null)
assert.equal(prepareGlobalRotation({...editions,gvana:{...editions.gvana,code:'US'}},pages),null)
assert.equal(prepareGlobalRotation({...editions,sad:{...editions.sad,name:123}},pages),null)
assert.equal(prepareGlobalRotation({...editions,newland:{name:'New',code:'XY',lang:'en'}},pages),null)
const noRadio={...pages};delete noRadio[RADIO]
assert.equal(sel('sad',{plan:prepareGlobalRotation(editions,noRadio)}).type,'edition')
const owned=sel('sad')
assert.equal(owned.originalDestination,RADIO)
assert.equal(plan.creative('HR','radio').originalDestination,owned.href)
assert.equal(renderOwnedRecord({...owned,originalDestination:'https://example.com'},'Source'),'')
assert.equal(plan.creative('HR','unknown'),null)
assert.equal(plan.creative('HR','third-party'),null)
for(const x of [{...owned,href:'https://example.com'},{...owned,href:'javascript:alert(1)'},{...owned,rights:{...owned.rights,kind:'third-party'}},{...owned,rights:{...owned.rights,reference:'unknown'}},{...owned,source:'evil<script>'}])assert.equal(renderOwnedRecord(x,'Source'),'')
console.log('PASS '+total+' global route assignments / full 199-day cycle; 200 territories, 201 keys; first-day pilot pairs, deduplicated Ghana placements and explicit English fallback; validity, unknown aliases, owned-only and encoded route checks; '+parityChecks+' destination parity checks across 600 immutable original destinations/creatives')

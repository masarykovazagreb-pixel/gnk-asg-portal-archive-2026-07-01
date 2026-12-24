// Stacked candidate: house promotions on the pinned 201 edition keys, grouped into 200 territories.
// Ghana aliases share ONE advertising placement. The representative is for rotation only:
// no edition is removed, redirected, re-canonicalized, or altered in news/RSS.
import {START,EXPIRES,TV,RADIO,hasRotationCopy,renderOwnedRecord} from './edition-rotation.js'
const KEY=/^[\p{Ll}0-9-]+$/u,CODE=/^[A-Z]{2}$/,LANG=/^[a-z]{2,3}$/
const DAY=86400000
const own=(o,k)=>o&&Object.hasOwn(o,k)
const keyRoute=s=>'/aktual/?country='+s
const linkRoute=s=>'/aktual/?country='+encodeURIComponent(s)
const FIRST=['HR','RS','DE','BR'],SECOND=['US','EG','IT','JP']
const POOL=['tv','radio','edition']
const GH_ALIASES=['gana','gvana']
const GH_SOURCE='gana' // deterministic campaign link, neither canonical nor retained RSS source
const fail=()=>null
export function prepareGlobalRotation(editions,pages) {
 if(!editions||typeof editions!=='object'||!pages||typeof pages!=='object')return fail()
 const groups=new Map(),lookup=new Map()
 for(const [key,value] of Object.entries(editions)){
   if(!KEY.test(key)||!CODE.test(value?.code)||!LANG.test(value?.lang)||!own(pages,keyRoute(key))||typeof value?.name!=='string'||!value.name.trim())return fail()
   if(!groups.has(value.code))groups.set(value.code,[])
   groups.get(value.code).push(key);lookup.set(key,value.code)
 }
 // The pinned release has 201 paths and 200 territorial identities. New/changed identity
 // mapping needs a reviewed candidate; do not silently include new aliases or markets.
 if(lookup.size!==201||groups.size!==200)return fail()
 const aliases=[...(groups.get('GH')||[])].sort()
 if(aliases.join(',')!==GH_ALIASES.join(','))return fail()
 if(editions.gana.lang!==editions.gvana.lang||editions.gana.name!==editions.gvana.name)return fail()
 for(const [code,keys] of groups)if(code!=='GH'&&keys.length!==1)return fail()
 for(const c of [...FIRST,...SECOND])if(!groups.has(c))return fail()
 const paired=new Set([...FIRST,...SECOND])
 const remaining=[...groups.keys()].filter(c=>!paired.has(c)).sort()
 if(remaining.length!==192)return fail()
 // Day zero is a balanced 100-position shift, preserving the four pilot pairs in both directions.
 const ring=[...FIRST,...remaining.slice(0,96),...SECOND,...remaining.slice(96)]
 const shifts=[100,...Array.from({length:199},(_,i)=>i+1).filter(x=>x!==100)]
 const pos=new Map(ring.map((code,i)=>[code,i]))
 const primary=new Map(ring.map(code=>[code,code==='GH'?GH_SOURCE:groups.get(code)[0]]))
 const hasRadio=own(pages,RADIO)
 // A campaign's original destination is fixed by source+type, never chosen by target/language.
 // A future third-party manifest must provide its own independently approved original destination.
 const catalog=new Map()
 for(const sourceCode of ring){
  const source=primary.get(sourceCode)
  for(const type of POOL){
   const originalDestination=type==='tv'?TV:type==='radio'?RADIO:linkRoute(source)
   catalog.set(sourceCode+':'+type,Object.freeze({creativeId:'owned-'+sourceCode+'-'+type,source,sourceCode,type,originalDestination}))
  }
 }
 const creative=(sourceCode,type)=>catalog.get(sourceCode+':'+type)||null
 const assignment=(target,day)=>{
   if(!lookup.has(target)||!Number.isSafeInteger(day)||day<0)return null
   const targetCode=lookup.get(target),index=pos.get(targetCode),sourceCode=ring[(index+shifts[day%shifts.length])%ring.length],source=primary.get(sourceCode)
   if(!source||sourceCode===targetCode)return null
   return {target,targetCode,source,sourceCode,index,day,sourceName:editions[source].name,localLang:editions[target].lang,placementId:targetCode+'-'+day}
 }
 return Object.freeze({assignment,creative,hasRadio,territoryCount:ring.length,editionCount:lookup.size})
}
const currentTV=(rows,now)=>Array.isArray(rows)&&rows.some(r=>r?.url===TV&&r.type==='Priopćenje'&&r.lang==='en'&&!r.hidden&&Number.isFinite(Date.parse(r.date))&&Date.parse(r.date)<=now)
export function selectGlobalRotation({plan,target,lang,rows=[],existingPromo=false,now=Date.now()}){
 if(!plan||!Number.isFinite(now)||now<START||now>=EXPIRES)return null
 const a=plan.assignment(target,Math.floor((now-START)/DAY))
 if(!a)return null
 const requestedLang=lang==='en'?'en':a.localLang
 const effectiveLang=hasRotationCopy(requestedLang)?requestedLang:'en'
 // The current gift panel already contains radio/TV. Do not duplicate those links or the gift.
 let type=existingPromo?'edition':POOL[(a.day+a.index)%POOL.length]
 if(type==='tv'&&!currentTV(rows,now)||type==='radio'&&!plan.hasRadio)type='edition'
 const creative=plan.creative(a.sourceCode,type)
 if(!creative||creative.source!==a.source)return null
 return Object.freeze({
   ...a,...creative,href:creative.originalDestination,requestedLang,lang:effectiveLang,
   validFrom:START,validUntil:EXPIRES,fallbackReason:requestedLang===effectiveLang?null:'local-language-not-approved',
   rights:Object.freeze({kind:'owned',status:'approved',owner:'Aktual Media',scope:'own-edition-text-only',reference:'owner-instruction-2026-12-24-global-rotation'}),
 })
}
export function renderGlobalRotation(input){
 const x=selectGlobalRotation(input)
 return x?renderOwnedRecord(x,x.sourceName):''
}

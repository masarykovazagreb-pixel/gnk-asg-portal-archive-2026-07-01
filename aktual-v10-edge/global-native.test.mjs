import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Miniflare} from 'miniflare'
import esbuild from 'esbuild'
import {START,TV} from './edition-rotation.js'
import {prepareGlobalRotation,selectGlobalRotation} from './global-edition-rotation.js'
const pages=JSON.parse(fs.readFileSync('pages.json','utf8')),editions=JSON.parse(fs.readFileSync('assets/izdanja.json','utf8'))
const plan=prepareGlobalRotation(editions,pages),rows=[{url:TV,lang:'en',type:'Priopćenje',date:'2026-12-20T14:00:00Z'}]
const routes=Object.keys(pages).filter(x=>x.startsWith('/aktual/?country='))
assert.equal(routes.length,201)
routes.push('/aktual/')
let checked=0
const priorSources=new Map()
for(const [run,now] of [START,START+86400000,Date.parse('2027-01-16T00:00:00+01:00')].entries()){
 const outfile='global-fixture-'+run+'.bundle.mjs'
 const giftVisible=now<Date.parse('2027-01-15T00:00:00Z')
 esbuild.buildSync({entryPoints:['global-native-fixture.mjs'],bundle:true,format:'esm',external:['cloudflare:workers'],outfile,define:{__TEST_CLOCK__:String(now)}})
 const mf=new Miniflare({workers:[{config:{name:'ads-global-local-fixture',compatibilityDate:'2026-07-01',manifest:{mainModule:outfile,modules:{[outfile]:{type:'esm',contents:fs.readFileSync(outfile,'utf8')}}},assets:{directory:'assets',runWorkerFirst:true,hasUserWorker:true,htmlHandling:'none',notFoundHandling:'none'},env:{ASSETS:{type:'assets'}}}}]})
 try{
  await mf.ready
  const gh=new Map()
  for(let i=0;i<routes.length;i+=12)await Promise.all(routes.slice(i,i+12).map(async path=>{
   const r=await mf.dispatchFetch('https://gnk-asg.hr'+path)
   assert.equal(r.status,200,path);checked++
   const doc=await r.text(),slug=new URL(path,'https://gnk-asg.hr').searchParams.get('country')
   const cards=[...doc.matchAll(/<aside class="am-global-rotation"[\s\S]*?<\/aside>/g)]
   assert.equal(cards.length,slug?1:0,path)
   const gifts=[...doc.matchAll(/<aside class="am-edition-promo"[\s\S]*?<\/aside>/g)]
   assert.equal(gifts.length,giftVisible?1:0,path)
   if(gifts.length){
    const gift=gifts[0][0]
    assert.ok(gift.includes('/aktual/limited-edition-quiz/'))
    assert.ok(gift.includes('https://gnk-asg.hr/radio/player/?lang=en&amp;station=synthwave-energy'))
    assert.ok(gift.includes(TV))
   }
   if(!slug)return
   const x=selectGlobalRotation({target:slug,now,rows,existingPromo:giftVisible,plan}),card=cards[0][0]
   assert.ok(x&&card.includes('data-creative="'+x.creativeId+'"'),path)
   assert.ok(card.includes('data-target="'+slug+'"'),path)
   assert.ok(card.includes('data-source-code="'+x.sourceCode+'"'),path)
   assert.ok(card.includes('data-target-code="'+x.targetCode+'"'),path)
   assert.ok(card.includes('data-placement="'+x.placementId+'"'),path)
   assert.ok(card.includes('lang="'+x.lang+'"'),path)
   assert.ok(card.includes('href="'+x.originalDestination+'"'),path)
   assert.equal((card.match(/<a /g)||[]).length,1,path)
   assert.doesNotMatch(card,/<img|<form|<input|<script/)
   if(giftVisible)assert.doesNotMatch(card,/limited-edition|radioaktual|three-adria-aktual-tv/)
   if(x.fallbackReason)assert.match(card,/data-language-fallback="en"/)
   else assert.doesNotMatch(card,/data-language-fallback=/)
   if(slug==='gana'||slug==='gvana')gh.set(slug,[x.placementId,x.creativeId,x.href].join('|'))
   if(run===1)assert.notEqual(priorSources.get(slug),x.sourceCode,path)
   priorSources.set(slug,x.sourceCode)
  }))
  assert.equal(gh.get('gana'),gh.get('gvana'))
  const r=await mf.dispatchFetch('https://gnk-asg.hr/aktual/?country=egipat&lang=en')
  assert.match(await r.text(),/class="am-global-rotation" lang="en" dir="ltr"/)
 }finally{await mf.dispose()}
}
console.log('PASS '+checked+'/606 native workerd HTML routes across 3 dates (25, 26 Dec and 16 Jan); all 201 country pages each day, central unchanged, gift/radio/TV preserved, day-to-day source changed, Ghana one placement, original destination and language parity')

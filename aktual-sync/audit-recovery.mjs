import assert from 'node:assert/strict'
import fs from 'node:fs'
import {refresh,pool} from './feeds.js'
import catalog from './catalog.json' with {type:'json'}
import editions from './editions.json' with {type:'json'}
assert.equal(Object.keys(editions).length,201)
assert.equal(Object.keys(catalog).length,201)
const candidates={
 azerbajdzan:[['Oxu.az','https://oxu.az/feed','az'],['Publika','https://publika.az/rss','az'],['SIA','https://sia.az/feed.php','az']],
 myanmar:[['BBC Burmese','https://feeds.bbci.co.uk/burmese/rss.xml','my']],
 kirgistan:[['Azattyk News','https://www.azattyk.org/api/z_jitl-vomx-tpev__q','ky'],['Azattyk Kyrgyzstan','https://www.azattyk.org/api/zoooml-vomx-tpepkpy','ky']],
 grenland:[['KNR','https://www.knr.gl/kl/news/rss','kl']],
 madagaskar:[['NewsMada (mixed Malagasy/French)','https://newsmada.com/feed','und']],
 maldivi:[['Mihaaru','https://mihaaru.com/rss','dv'],['CNM','https://cnm.mv/rss','dv'],['Thiladhun','https://thiladhun.com/feed','dv'],['PSM','https://psmnews.mv/feed','dv']],
 brunej:[['Media Permata','https://mediapermata.com.bn/feed/','ms']]
}
const checks=[]
for(const [country,feeds] of Object.entries(catalog)){
 const urls=new Set()
 for(const f of feeds){
  assert(!urls.has(f.url),'Duplicate feed '+country);urls.add(f.url)
  if(f.regionalFallback){
   assert.equal(f.language,editions[country].lang)
   assert(f.linkOnly && f.sourceCountry!==country && editions[f.sourceCountry])
   assert(catalog[f.sourceCountry].some(x=>x.url===f.url&&!x.regionalFallback))
   checks.push({country,...f})
  }
 }
}
for(const [country,feeds] of Object.entries(candidates))for(const [name,url,language] of feeds)checks.push({country,name,url,language,linkOnly:true,category:'news',candidate:true})
const unique=[...new Map(checks.map(f=>[f.url,f])).values()]
const results=await pool(unique,5,async f=>{
 const r=await refresh(f,{},Date.now(),25)
 return {url:f.url,ok:r.ok,http:r.http,error:r.error,entries:r.items?.length||0,latest:r.items?.[0]?.date||null}
})
const byUrl=new Map(results.map(r=>[r.url,r]))
const feedReport=checks.map(f=>({...f,...byUrl.get(f.url)}))
const status=await pool(Object.keys(editions),5,async country=>{
 try{
  const r=await fetch('https://gnk-asg.hr/aktual/api/sync/status/'+encodeURIComponent(country),{signal:AbortSignal.timeout(15000),redirect:'error',headers:{accept:'application/json'}})
  if(!r.ok)return {country,http:r.status,error:'http'}
  const d=await r.json()
  if(d.country!==country||!Number.isFinite(d.news)||!Number.isFinite(d.sourcesOk))return {country,http:r.status,error:'invalid_status'}
  return {country,http:r.status,news:d.news,sourcesOk:d.sourcesOk,sourcesConfigured:d.sourcesConfigured,lastRun:d.lastRun,lastSuccess:d.lastSuccess,ageMinutes:d.lastSuccess?Math.round((Date.now()-d.lastSuccess)/60000):null}
 }catch(e){return {country,error:String(e.message).slice(0,120)}}
})
const report={checkedAt:new Date().toISOString(),feedReport,status}
fs.writeFileSync('rss-recovery-audit.json',JSON.stringify(report,null,2))
console.log(JSON.stringify({regionalAndCandidateChecks:checks.length,uniqueFeeds:unique.length,working:results.filter(x=>x.ok).length,editionsChecked:status.length,statusAvailable:status.filter(x=>!x.error).length,empty:status.filter(x=>x.news===0).map(x=>x.country),stale:status.filter(x=>x.ageMinutes>10).map(x=>x.country),unreachable:status.filter(x=>x.error).map(x=>x.country),failedFeeds:results.filter(x=>!x.ok)},null,2))

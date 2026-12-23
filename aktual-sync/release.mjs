import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN
const name='gnk-asg-aktual-v10-sync',domain='gnk-asg.hr',pattern=domain+'/aktual/api/sync/*'
assert(token&&account)
async function cf(path,method='GET',body){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)})
 const data=await res.json()
 if(!res.ok||!data.success)throw Error(method+' '+path.split('/').at(-1)+' HTTP '+res.status+' codes '+data.errors.map(e=>e.code))
 return data.result
}
const zone=(await cf('zones?name='+domain)).find(z=>z.account.id===account&&z.name===domain&&z.status==='active')
assert(zone)
const routes='zones/'+zone.id+'/workers/routes',scripts='accounts/'+account+'/workers/scripts'
const prior=(await cf(routes)).find(r=>r.pattern===pattern)
assert(prior?.script===name,'Expected existing V10 sync route; refusing to create or change a route')
const expected='68ea9c48-de12-4a74-9a11-f647f6599813'
const activeVersion=async()=>{
 const v=(await cf(scripts+'/'+name+'/deployments')).deployments[0].versions
 assert(v.length===1&&v[0].percentage===100,'Expected one active sync version')
 return v[0].version_id
}
const expectedSha=process.env.GITHUB_SHA
assert.match(expectedSha??'',/^[a-f0-9]{40}$/)
assert.equal(await activeVersion(),expected,'Sync baseline changed before upload')
const result=spawnSync('node_modules/.bin/wrangler',['deploy','--config','wrangler.json','--message','Aktual V10 sync '+process.env.GITHUB_SHA],{encoding:'utf8',timeout:160000})
const output=(result.stdout+'\n'+result.stderr).replaceAll(account,'[redacted]').replaceAll(token,'[redacted]')
if(result.status!==0){
 console.log(output.split('\n').filter(l=>/ERROR|error|code:|permission|failed|denied|not allowed|invalid|requires|migration|Durable Object/i.test(l)).slice(-14).join('\n'))
 throw Error('Isolated script upload failed')
}
const version=await activeVersion()
assert.notEqual(version,expected,'Sync upload did not advance')
const versionData=await cf(scripts+'/'+name+'/versions/'+version)
assert.equal(versionData.annotations?.['workers/message'],'Aktual V10 sync '+expectedSha,'Another sync release is active; refusing rollback')
console.log('VERSION',version)
try{
 const schedules=await cf(scripts+'/'+name+'/schedules')
 assert(schedules.schedules.some(s=>s.cron==='* * * * *'))
 assert.equal((await cf(routes)).find(r=>r.pattern===pattern)?.script,name,'Dedicated route changed')
 const get=async path=>{
   const r=await fetch('https://gnk-asg.hr/aktual/'+path,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{accept:'application/json','cache-control':'no-cache'}})
   assert.equal(r.status,200)
   return await r.json()
 }
 const hr=await get('api/news?country=hrvatska&limit=1')
 assert(hr.items?.length>0,'Croatian edition interrupted')
 const priorTgw=await get('api/news?country=gvatemala')
 assert(priorTgw.items?.some(x=>x.sourceName==='Radio TGW Guatemala'),'Previously verified TGW links interrupted')

 const desiredAz='https://president.az/az/rss'
 const desiredDanas='https://www.danas.rs/rubrika/vesti/ekonomija/feed/'
 let foundUz=false,foundAz=false,foundDanas=false
 for(let i=0;i<15&&!(foundUz&&foundAz&&foundDanas);i++){
   const pending=[]
   if(!foundUz)pending.push(get('api/sync/news/uzbekistan').then(country=>{
     const group=country.items?.filter(x=>x.sourceUrl==='https://cbu.uz')??[]
     if(!group.length)return
     assert(group.every(x=>x.image===null&&!('description' in x)&&new URL(x.link).origin==='https://cbu.uz'))
     console.log('CHECK Uzbekistan attributed Central Bank links',group.length)
     foundUz=true
   }))
   if(!foundAz)pending.push(get('api/sync/news/azerbajdzan').then(country=>{
     assert.equal(country.country,'azerbajdzan')
     assert.equal(country.localLanguage,'az')
     const group=country.items?.filter(x=>x.sourceId===desiredAz)??[]
     if(!group.length)return
     assert(group.every(x=>x.country==='azerbajdzan'&&x.language==='az'&&x.sourceUrl==='https://president.az'&&x.image===null&&!('description' in x)&&!('body' in x)&&new URL(x.link).origin==='https://president.az'))
     console.log('CHECK Azerbaijan attributed same-origin Azerbaijani links',group.length)
     foundAz=true
   }))
   if(!foundDanas)pending.push(get('api/sync/news/srbija').then(country=>{
     assert.equal(country.country,'srbija')
     assert.equal(country.localLanguage,'sr')
     const group=country.items?.filter(x=>x.sourceId===desiredDanas)??[]
     if(!group.length)return
     const allDanas=country.items.filter(x=>[desiredDanas,'https://www.danas.rs/feed/'].includes(x.sourceId))
     assert(group.every(x=>x.country==='srbija'&&x.language==='sr'&&x.category==='biznis'&&x.sourceUrl==='https://www.danas.rs'&&new URL(x.link).pathname.startsWith('/vesti/ekonomija/')))
     assert(allDanas.every(x=>x.image===null&&!('description' in x)&&!('content' in x)&&!('body' in x)&&new URL(x.link).origin==='https://www.danas.rs'&&!/^\/(dijalog|kolumne|licni-stavovi)(\/|$)/i.test(new URL(x.link).pathname)))
     assert.equal(new Set(allDanas.map(x=>x.link)).size,allDanas.length)
     console.log('CHECK Serbia attributed Danas economy links',group.length)
     foundDanas=true
   }))
   await Promise.all(pending)
   if(!(foundUz&&foundAz&&foundDanas)&&i<14)await delay(24000)
 }
 assert(foundUz,'CBU did not appear during one complete rotation')
 assert(foundAz,'Azerbaijan official AZ feed did not appear during one complete rotation')
 assert(foundDanas,'Danas economy attributed links did not appear during one complete rotation')
 console.log('CHECK previous sync route and cron unchanged')
}catch(err){
 if(await activeVersion()===version){
   await cf(scripts+'/'+name+'/deployments','POST',{strategy:'percentage',versions:[{version_id:expected,percentage:100}]})
   console.log('CHECK rollback',await activeVersion())
 }
 throw err
}

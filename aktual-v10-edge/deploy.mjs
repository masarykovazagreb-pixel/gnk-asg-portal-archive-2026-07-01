import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import fs from 'node:fs'
const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN
const name='gnk-asg-aktual-v10-isolated',domain='gnk-asg.hr',patterns=[domain+'/aktual/*',domain+'/aktual/',domain+'/aktual']
assert(token&&account)
async function cf(path,method='GET',body){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)})
 const data=await res.json()
 if(!res.ok||!data.success)throw Error(method+' '+path.split('/').at(-1)+' HTTP '+res.status+' codes '+data.errors.map(e=>e.code))
 return data.result
}
const zone=(await cf('zones?name='+domain)).find(z=>z.account.id===account&&z.name===domain&&z.status==='active')
assert(zone,'Account and zone mismatch')
const routes='zones/'+zone.id+'/workers/routes',scripts='accounts/'+account+'/workers/scripts'
const prior=await cf(routes)
for(const route of prior)if(patterns.includes(route.pattern)||route.pattern.includes('gnk-asg.hr/aktual/'))throw Error('Existing route requires review: '+route.pattern)
const existing=(await cf(scripts)).some(s=>s.id===name)
const expected='81215f88-0624-474d-9f91-f7df99d06971'
const currentVersion=async()=> (await cf(scripts+'/'+name+'/deployments')).deployments[0].versions.find(v=>v.percentage===100)?.version_id
if(existing)assert.equal(await currentVersion(),expected,'Unexpected Worker version')
for(const phase of ['http_request_dynamic_redirect','http_request_redirect','pagerules']){
 const endpoint=phase==='pagerules'?'pagerules':'rulesets/phases/'+phase+'/entrypoint'
 try{
  const result=await cf('zones/'+zone.id+'/'+endpoint)
  const rules=result.rules||result
  const matching=rules.filter(r=>JSON.stringify(r).includes('aktual')&&r.enabled!==false&&r.status!=='disabled')
  console.log('CHECK',phase,'active matches',matching.length,matching.map(r=>r.id))
 }catch(err){console.log('CHECK',phase,err.message)}
}
const portal=await fetch('https://gnk-asg.hr/',{redirect:'manual'})
assert.equal(portal.status,200)
const title=(await portal.text()).match(/<title[^>]*>[^<]+/i)?.[0]
assert(title)
if(!existing){
const result=spawnSync('node_modules/.bin/wrangler',['deploy','--config','wrangler.json','--message','Aktual V10 '+process.env.GITHUB_SHA],{encoding:'utf8',timeout:240000})
const output=(result.stdout+'\n'+result.stderr).replaceAll(account,'[redacted]').replaceAll(token,'[redacted]')
if(result.status!==0){
 console.log(output.split('\n').filter(l=>/ERROR|error|code:|permission|failed|denied|not allowed|invalid|requires/i.test(l)).slice(-12).join('\n'))
 throw Error('Isolated script upload failed')
}
}
const deployment=(await cf(scripts+'/'+name+'/deployments')).deployments[0]
const version=deployment.versions.find(v=>v.percentage===100)?.version_id
assert(version)
console.log('VERSION '+version)
fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'Worker '+name+' version '+version+'\n')
const created=[]
try{
 for(const pattern of patterns){
   const route=await cf(routes,'POST',{pattern,script:name})
   created.push(route.id)
   console.log('ROUTE '+pattern)
 }
 const active=await cf(routes)
 assert(patterns.every(pattern=>active.some(r=>r.script===name&&r.pattern===pattern)))
 await delay(8000)
 const probes=['','?country=hrvatska','manifest.webmanifest','sw.js','sitemap.xml','api/news?country=hrvatska&limit=300','_next/static/chunks/2j27hz60yp2dv.js','sport']
 await Promise.all(probes.map(async path=>{
   const r=await fetch('https://gnk-asg.hr/aktual/'+path,{redirect:'manual',signal:AbortSignal.timeout(25000)})
   console.log('CHECK',path||'root',r.status,r.headers.has('x-aktual-source'),r.headers.get('location')?.split('?')[0]||'')
 }))
 const verify=spawnSync(process.execPath,['verify.mjs'],{stdio:'inherit',timeout:140000,env:{PATH:process.env.PATH,HOME:process.env.HOME}})
 assert.equal(verify.status,0,'Public verification failed')
 const current=await fetch('https://gnk-asg.hr/',{redirect:'manual'})
 assert(current.status===200&&(await current.text()).includes(title),'Portal changed')
 console.log('CHECK portal unchanged title/status')
}catch(err){
 for(const id of created.reverse()){
   try{await cf(routes+'/'+id,'DELETE');console.log('ROUTE reverted')}catch{console.log('ROUTE rollback failed, review immediately')}
 }
 throw err
}

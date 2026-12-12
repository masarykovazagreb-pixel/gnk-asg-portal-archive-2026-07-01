import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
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
assert(!prior||prior.script===name)
const previous=(await cf(scripts)).some(s=>s.id===name)
if(previous){
 const old=(await cf(scripts+'/'+name+'/deployments')).deployments[0].versions[0].version_id
 console.log('CHECK prior',old)
 assert.equal(old,'a64c9e15-1c7e-437d-8f6e-2a41ca7ee9db')
}
const result=spawnSync('node_modules/.bin/wrangler',['deploy','--config','wrangler.json','--message','Aktual V10 sync '+process.env.GITHUB_SHA],{encoding:'utf8',timeout:160000})
const output=(result.stdout+'\n'+result.stderr).replaceAll(account,'[redacted]').replaceAll(token,'[redacted]')
if(result.status!==0){
 console.log(output.split('\n').filter(l=>/ERROR|error|code:|permission|failed|denied|not allowed|invalid|requires|migration|Durable Object/i.test(l)).slice(-14).join('\n'))
 throw Error('Isolated script upload failed')
}
const version=(await cf(scripts+'/'+name+'/deployments')).deployments[0].versions[0].version_id
console.log('VERSION',version)
const schedules=await cf(scripts+'/'+name+'/schedules')
assert(schedules.schedules.some(s=>s.cron==='* * * * *'))
if(!prior)await cf(routes,'POST',{pattern,script:name})
console.log('CHECK cron registered')

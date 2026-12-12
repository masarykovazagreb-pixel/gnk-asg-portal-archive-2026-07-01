import './normalize-images.mjs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import fs from 'node:fs'
import {soleVersion,stampedSha,validateBaseline} from './release-provenance.mjs'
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
assert(patterns.every(p=>prior.some(r=>r.pattern===p&&r.script===name)),'Unexpected routing')
const currentVersion=async()=>soleVersion((await cf(scripts+'/'+name+'/deployments')).deployments[0].versions)
const versionMetadata=id=>cf(scripts+'/'+name+'/versions/'+id)
const current=process.env.GITHUB_SHA
const git=(...args)=>{
 const run=spawnSync('git',args,{encoding:'utf8',timeout:15000})
 assert.equal(run.status,0,'Unable to verify checked-out release')
 return run.stdout.trim()
}
const branchTip=async()=>{
 const r=await fetch('https://api.github.com/repos/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/git/ref/heads/isolated/aktual-v10-edge',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)})
 assert(r.ok,'Unable to confirm latest V10 branch')
 return (await r.json()).object?.sha
}
const expected=await currentVersion()
const base=stampedSha(await versionMetadata(expected),expected)
const firstParents=git('rev-list','--first-parent','--max-count=20','HEAD').split('\n')
assert(firstParents.includes(base),'Active baseline missing from bounded history')
const changed=git('diff','--no-renames','--name-only','-z',base,current).split('\0').filter(Boolean)
validateBaseline({base,current,branchTip:await branchTip(),checkout:git('rev-parse','HEAD'),firstParents,changed})
const portal=await fetch('https://gnk-asg.hr/',{redirect:'manual'})
assert.equal(portal.status,200)
const title=(await portal.text()).match(/<title[^>]*>[^<]+/i)?.[0]
assert(title)
{
assert.equal(await branchTip(),current,'V10 branch advanced before upload')
assert.equal(await currentVersion(),expected,'Live Worker changed immediately before deploy')
const result=spawnSync('node_modules/.bin/wrangler',['deploy','--config','wrangler.json','--message','Aktual V10 '+process.env.GITHUB_SHA],{encoding:'utf8',timeout:240000})
const output=(result.stdout+'\n'+result.stderr).replaceAll(account,'[redacted]').replaceAll(token,'[redacted]')
if(result.status!==0){
 console.log(output.split('\n').filter(l=>/ERROR|error|code:|permission|failed|denied|not allowed|invalid|requires/i.test(l)).slice(-12).join('\n'))
 throw Error('Isolated script upload failed')
}
}
const version=await currentVersion()
assert.notEqual(version,expected,'Worker upload did not advance')
assert.equal(stampedSha(await versionMetadata(version),version),current,'Another deployment completed; refusing rollback')
console.log('VERSION '+version)
fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'Worker '+name+' version '+version+'\n')
try{
 await delay(12000)
 const active=await cf(routes)
 assert(patterns.every(pattern=>active.some(r=>r.script===name&&r.pattern===pattern)))
 const verify=spawnSync(process.execPath,['verify.mjs'],{stdio:'inherit',timeout:145000,env:{PATH:process.env.PATH,HOME:process.env.HOME}})
 assert.equal(verify.status,0,'Public verification failed')
 const current=await fetch('https://gnk-asg.hr/',{redirect:'manual'})
 assert(current.status===200&&(await current.text()).includes(title),'Portal changed')
 console.log('CHECK portal unchanged title/status')
}catch(err){
 if(await currentVersion()===version){
   await cf(scripts+'/'+name+'/deployments','POST',{strategy:'percentage',versions:[{version_id:expected,percentage:100}]})
   console.log('CHECK rollback',await currentVersion())
 }
 throw err
}

import {routes} from './worker.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const {TOKEN,ACCOUNT,GITHUB_SHA:sha,GITHUB_REPOSITORY:repo}=process.env
const name='gnk-asg-sitemap-discovery',host='gnk-asg.hr',portal='gnk-asg-direct-operator'
const scripts='accounts/'+ACCOUNT+'/workers/scripts'
async function cf(p,method='GET',body){
 const r=await fetch('https://api.cloudflare.com/client/v4/'+p,{method,headers:{authorization:'Bearer '+TOKEN,...(typeof body==='string'?{'content-type':'application/json'}:{})},body,redirect:'error'})
 const d=await r.json()
 assert(r.ok&&d.success,method+' HTTP '+r.status+' '+d.errors.map(e=>e.code))
 return d.result
}
const zone=(await cf('zones?name='+host)).find(x=>x.account.id===ACCOUNT&&x.status==='active'&&x.name===host)
const base='zones/'+zone.id+'/workers/routes'
const all=await cf(base)
assert(all.some(x=>x.pattern===host+'/*'&&x.script===portal))
const seo='gnk-asg-seo-indexing-tool',bindings={}
for(const path of routes){
 const found=all.filter(x=>x.pattern===host+'/'+path)
 assert(found.length===1&&found[0].script===name,'Unexpected owner')
 bindings[path]=['robots.txt','sitemap.xml'].includes(path)?'SEO':'PORTAL'
}
const version=async()=>{
 const v=(await cf(scripts+'/'+name+'/deployments')).deployments[0].versions
 assert(v.length===1&&v[0].percentage===100)
 return v[0].version_id
}
const prior=await version()
assert.equal(prior,'3feef0a2-4529-418d-ae09-3e77a13c6a9c')
const tip=await fetch('https://api.github.com/repos/'+repo+'/commits/isolated/gnk-discovery').then(r=>r.json())
assert(tip.sha===sha&&/^[a-f0-9]{40}$/.test(sha))
const data=new FormData()
data.set('metadata',JSON.stringify({main_module:'worker.mjs',compatibility_date:'2026-01-01',bindings:[{type:'service',name:'PORTAL',service:portal},{type:'service',name:'SEO',service:seo}]}))
const code='const SOURCE='+JSON.stringify(bindings)+';const SHA="'+sha+'",SEED='+fs.readFileSync('discovery/seed.json','utf8')+';\n'+fs.readFileSync('discovery/worker.mjs','utf8')
data.set('worker.mjs',new Blob([code],{type:'application/javascript+module'}),'worker.mjs')
await cf(scripts+'/'+name,'PUT',data)
const active=await version()
console.log('VERSION',active)
assert.notEqual(active,prior)
try{
 for(const path of routes.slice().reverse()){
  let ok=false
  for(let n=0;n<10&&!ok;n++){
   await new Promise(r=>setTimeout(r,2500))
   const r=await fetch('https://'+host+'/'+path,{redirect:'manual'})
   const text=await r.text()
   console.log('PUBLIC',path,r.status,text.length,r.headers.get('x-gnk-discovery')===sha)
   ok=!text.includes('dingo-ima-samo-godinu-dana-i-trazi-obitelj-ae8c2f')&&r.ok&&r.headers.get('x-gnk-discovery')===sha&&(path==='robots.txt'?text.includes('User-agent: *')&&text.includes('/aktual/sitemap.xml'):path==='sitemap-index.xml'?text.includes('/aktual/sitemap.xml')&&text.includes('/kanal/zagreb/sitemap.xml'):text.includes('</urlset>')&&text.length>1000&&(path!=='sitemap.xml'||text.includes('/aktual/')&&!text.includes('.css')))
  }
  assert(ok,path)
 }
 for(const p of ['','aktual/','aktual/sitemap.xml'])assert.equal((await fetch('https://'+host+'/'+p)).status,200)
}catch(e){
 assert.equal(await version(),active)
 await cf(scripts+'/'+name+'/deployments','POST',JSON.stringify({strategy:'percentage',versions:[{version_id:prior,percentage:100}]}))
 console.log('Restored prior version')
 throw e
}

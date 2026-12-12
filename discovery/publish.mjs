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
const seo='gnk-asg-seo-indexing-tool',original={},bindings={}
for(const path of routes){
 const found=all.filter(x=>x.pattern.split('://').pop()===host+'/'+path)
 console.log('CHECK',path,found.map(x=>x.script))
 original[path]=found[0]||null
 bindings[path]=found[0]?.script===seo?'SEO':'PORTAL'
}
for(const x of Object.values(original))if(x)assert([portal,seo].includes(x.script),'Unexpected route owner')
assert(!(await cf(scripts)).some(x=>x.id===name),'Existing deployment')
const tip=await fetch('https://api.github.com/repos/'+repo+'/commits/isolated/gnk-discovery').then(r=>r.json())
assert(tip.sha===sha&&/^[a-f0-9]{40}$/.test(sha))
const data=new FormData()
data.set('metadata',JSON.stringify({main_module:'worker.mjs',compatibility_date:'2026-01-01',bindings:[{type:'service',name:'PORTAL',service:portal},{type:'service',name:'SEO',service:seo}]}))
const code='const SOURCE='+JSON.stringify(bindings)+';const SHA="'+sha+'",SEED='+fs.readFileSync('discovery/seed.json','utf8')+';\n'+fs.readFileSync('discovery/worker.mjs','utf8')
data.set('worker.mjs',new Blob([code],{type:'application/javascript+module'}),'worker.mjs')
await cf(scripts+'/'+name,'PUT',data)
console.log('VERSION',(await cf(scripts+'/'+name+'/deployments')).deployments[0].versions[0].version_id)
const ids=[]
try{
 for(const path of routes.slice().reverse()){
  const was=original[path]
  const current=(await cf(base)).find(x=>x.pattern.split('://').pop()===host+'/'+path)
  assert((current?.id||null)===(was?.id||null)&&current?.script===was?.script)
  const x=await cf(was?base+'/'+was.id:base,was?'PUT':'POST',JSON.stringify({pattern:was?.pattern||host+'/'+path,script:name}))
  ids.push([x.id,was])
  let ok=false
  for(let n=0;n<10&&!ok;n++){
   await new Promise(r=>setTimeout(r,2500))
   const r=await fetch('https://'+host+'/'+path,{redirect:'manual'})
   const text=await r.text()
   console.log('PUBLIC',path,r.status,text.length,r.headers.get('x-gnk-discovery')===sha)
   ok=r.ok&&r.headers.get('x-gnk-discovery')===sha&&(path==='robots.txt'?text.includes('User-agent: *')&&text.includes('/aktual/sitemap.xml'):path==='sitemap-index.xml'?text.includes('/aktual/sitemap.xml')&&text.includes('/kanal/zagreb/sitemap.xml'):text.includes('</urlset>')&&text.length>1000&&(path!=='sitemap.xml'||text.includes('/aktual/')&&!text.includes('.css')))
  }
  assert(ok,path)
 }
 for(const p of ['','aktual/','aktual/sitemap.xml'])assert.equal((await fetch('https://'+host+'/'+p)).status,200)
}catch(e){
 for(const [id,was] of ids.reverse())await cf(base+'/'+id,was?'PUT':'DELETE',was?JSON.stringify({pattern:was.pattern,script:was.script}):undefined)
 console.log('Restored original sitemap routes')
 throw e
}

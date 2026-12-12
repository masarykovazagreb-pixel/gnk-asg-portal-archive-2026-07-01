// Run only in a trusted, authorized server workspace. Never include a key in a chat.
import fs from 'node:fs'
import crypto from 'node:crypto'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve,dirname,sep} from 'node:path'
const [mode,file]=process.argv.slice(2)
const dir=dirname(fileURLToPath(import.meta.url)),registry=dir+'/devices.json'
const session=resolve(process.env.AKTUAL_SESSION_FILE||'')
assert(process.env.AKTUAL_SESSION_FILE&&!session.startsWith(dirname(dir)+sep),'Choose a private file outside the repository')
const devices=JSON.parse(fs.readFileSync(registry))
if(mode==='enrol'||mode==='enrol-original'){
 const pair=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'})
 fs.writeFileSync(session,pair.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'})
 const key=pair.publicKey.export({format:'der',type:'spki'}).toString('base64')
 const list=devices.filter(d=>!d.session||d.until>Date.now())
 const original=mode==='enrol-original'
 const entries=original?[JSON.parse(fs.readFileSync(file,'utf8'))].flat():[]
 if(original)assert(entries.length&&entries.every(a=>a.author&&a.ai===false&&a.reviewed===true&&a.rights===true))
 list.push({key,session:true,agent:!original,approved:entries.map(a=>crypto.createHash('sha256').update(JSON.stringify({...a,action:'publish'})).digest('hex')),until:Date.now()+3600000})
 fs.writeFileSync(registry,JSON.stringify(list)+'\n')
 console.log('Deploy only the public registry through the isolated release workflow before publishing.')
 process.exitCode=0
}else{
 assert(['status','publish'].includes(mode))
 assert((fs.statSync(session).mode&0o077)===0)
 const key=fs.readFileSync(session)
 const pub=crypto.createPublicKey(key).export({format:'der',type:'spki'}).toString('base64')
 const device=devices.find(d=>d.key===pub&&d.until>Date.now());assert(device,'Session not active')
 function request(path,data){
  assert(/^\/aktual\/[a-z0-9./-]*$/.test(path)&&!path.includes('..'))
  const args=['-fsS','--max-time','35','https://gnk-asg.hr'+path]
  let input=''
  if(data){
   const t=Date.now();input=JSON.stringify(data)
   const sig=crypto.sign('sha256',Buffer.from('aktual-v2\n'+t+'\n'+input),{key,dsaEncoding:'ieee-p1363'}).toString('base64')
   args.push('-H','content-type: application/json','-H','x-device: '+pub,'-H','x-signature: '+sig,'-H','x-time: '+t,'--data-binary','@-')
  }
  const r=spawnSync('curl',args,{input,maxBuffer:16000000})
  assert.equal(r.status,0,'Request failed. Check status before retrying.')
  return r.stdout.toString()
 }
 const post=d=>JSON.parse(request('/aktual/api/objavi',d))
 const previous=post({action:'status'})
 if(mode==='publish'){
  const rows=[JSON.parse(fs.readFileSync(file,'utf8'))].flat()
  assert(rows.length>0&&new Set(rows.map(a=>a.title)).size===rows.length)
  for(const a of rows){
   assert(a.rights===true&&a.photo?.startsWith('data:image/webp;base64,'))
   if(device.agent)assert(a.ai===true&&a.aiGovernance?.usedAI===true&&a.aiGovernance.disclosure?.visible&&a.sources?.length)
   else assert(device.approved?.includes(crypto.createHash('sha256').update(JSON.stringify({...a,action:'publish'})).digest('hex')))
   assert(!a.action||a.action==='publish')
  }
  for(const a of rows){
   if(previous.some(x=>x.title===a.title)){console.log('Already submitted, check status:',a.title);continue}
   const r=post({...a,action:'publish'})
   console.log(r.url,r.date,r.release)
   if(Date.parse(r.date)<=Date.now()){
    assert(request(r.url).includes('rel="canonical" href="https://gnk-asg.hr'+r.url+'"'))
    const map=request('/aktual/sitemap.xml')
    assert(map.includes('<loc>https://gnk-asg.hr'+r.url+'</loc>'))
    for(let i=1;i<=r.images.length;i++){
     const slide=r.url+'slika-'+i+'/'
     assert(request(slide).includes('rel="canonical" href="https://gnk-asg.hr'+slide+'"')&&map.includes('<loc>https://gnk-asg.hr'+slide+'</loc>'))
    }
   }
  }
 }else console.log(JSON.stringify(previous.map(({url,date,idx,retry,release,hidden})=>({url,date,idx,retry,release,hidden}))))
}

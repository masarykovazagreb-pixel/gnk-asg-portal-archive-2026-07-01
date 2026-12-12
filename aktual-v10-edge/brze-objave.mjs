// BRZE OBJAVE. No persistent credentials. Invoke from a trusted checkout.
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {createHash,generateKeyPairSync} from 'node:crypto'

const dir=dirname(fileURLToPath(import.meta.url))
const repo='masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01'
const remote='https://github.com/'+repo+'.git',branch='isolated/aktual-v10-edge',ref='refs/heads/'+branch
const [mode='check',input]=process.argv.slice(2)
const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',timeout:90000,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim()
const tip=()=>git('ls-remote','--exit-code',remote,ref).split(/\s/)[0]
function checkout(){
 assert.equal(git('branch','--show-current'),branch)
 assert(git('remote','get-url','--push','origin')===remote,'Unexpected origin')
 assert.equal(git('diff','--cached','--name-only'),'','Other changes staged')
 assert.equal(git('status','--porcelain','--','.'),'','Use a clean V2 checkout')
 const sha=git('rev-parse','HEAD')
 assert.equal(sha,tip(),'Synchronize the isolated branch first')
 return sha
}
function workflow(sha){
 const url='https://api.github.com/repos/'+repo+'/actions/workflows/aktual-v10.yml/runs?event=push&head_sha='+sha+'&t='+Date.now()
 const data=execFileSync('curl',['-fsS','--max-time','20',url],{encoding:'utf8',maxBuffer:4000000})
 return JSON.parse(data).workflow_runs.find(r=>r.head_sha===sha&&r.head_branch===branch&&r.event==='push')
}
async function ready(sha){
 for(let i=0;i<60;i++){
  let run
  try{run=workflow(sha)}catch{if(i===59)throw Error('GitHub status unavailable')}
  if(run?.status==='completed'){
   console.log(run.html_url,run.conclusion)
   assert.equal(run.conclusion,'success','Deployment did not pass')
   assert.equal(tip(),sha,'Deployment superseded')
   return
  }
  await delay(12000)
 }
 throw Error('Timed out waiting for the approved release')
}
function prepare(file){
 const entries=[JSON.parse(fs.readFileSync(file,'utf8'))].flat()
 assert(entries.length&&new Set(entries.map(a=>a.title)).size===entries.length)
 for(const a of entries){
  assert(a.rights===true&&typeof a.ai==='boolean'&&a.ai===entries[0].ai)
  assert(a.title?.trim()&&a.title.length<=180&&a.body?.trim()&&a.body.length<=40000)
  assert(a.photo?.startsWith('data:image/webp;base64,')&&(!a.action||a.action==='publish'))
  if(a.ai)assert(a.aiGovernance?.usedAI===true&&a.aiGovernance.disclosure?.visible&&a.sources?.length)
  else assert(a.author?.trim()&&a.reviewed===true)
 }
 return entries
}
assert(['check','publish','test-session'].includes(mode),'Use check or publish <file>')
const entries=mode==='publish'?prepare(input):[]
const head=checkout()
git('push','--dry-run',remote,head+':'+ref)
if(mode==='check'){
 await ready(head)
 console.log('BRZE OBJAVE · GitHub ready. No content sent. Authorization is scoped to the batch at publish time.')
}else{
 const temp=fs.mkdtempSync(join(tmpdir(),'aktual-private-'))
 const session=join(temp,'session.pem'),batch=join(temp,'batch.json')
 try{
  assert(!fs.realpathSync(temp).startsWith(dirname(dir)+sep))
  const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
  fs.writeFileSync(session,pair.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'})
  fs.writeFileSync(batch,JSON.stringify(entries),{mode:0o600,flag:'wx'})
  const key=pair.publicKey.export({format:'der',type:'spki'}).toString('base64')
  const approved=entries.map(a=>createHash('sha256').update(JSON.stringify({...a,action:'publish'})).digest('hex'))
  const registry=join(dir,'devices.json')
  const list=JSON.parse(fs.readFileSync(registry)).filter(d=>!d.session||d.until>Date.now())
  list.push({key,session:true,batchOnly:true,agent:entries[0]?.ai===true,approved,until:Date.now()+1800000})
  assert.equal(checkout(),head)
  fs.writeFileSync(registry,JSON.stringify(list)+'\n')
  git('-c','user.name=Codex','-c','user.email=codex@users.noreply.github.com','commit','--only','-m','Register temporary scoped Aktual publishing session','--','devices.json')
  const sha=git('rev-parse','HEAD')
  assert.equal(git('diff','--name-only',head,sha),'aktual-v10-edge/devices.json')
  git('push',remote,sha+':'+ref)
  console.log(sha)
  await ready(sha)
  const invoke=(...args)=>execFileSync(process.execPath,[join(dir,'chat-publish.mjs'),...args],{env:{...process.env,AKTUAL_SESSION_FILE:session},encoding:'utf8',maxBuffer:4000000})
  assert.deepEqual(JSON.parse(invoke('status')),[])
  console.log('Signed status verified')
  if(entries.length)console.log(invoke('publish',batch))
 }finally{
  for(const path of [session,batch])if(fs.existsSync(path))fs.unlinkSync(path)
  fs.rmdirSync(temp)
 }
}

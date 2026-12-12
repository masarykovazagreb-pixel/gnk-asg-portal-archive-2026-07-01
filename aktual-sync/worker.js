import {DurableObject} from 'cloudflare:workers'
import catalog from './catalog.json'
import {refresh,pool,merged} from './feeds.js'
const keys=Object.keys(catalog)
export class Edition extends DurableObject{
 constructor(ctx,env){
  super(ctx,env)
  this.sql=ctx.storage.sql
  this.sql.exec('CREATE TABLE IF NOT EXISTS edition(id INTEGER PRIMARY KEY, payload TEXT)')
 }
 state(){return JSON.parse(this.sql.exec('SELECT payload FROM edition WHERE id=1').toArray()[0]?.payload||'null')}
 async run(country,slot){
  if(this.job)return this.job
  this.job=this.update(country,slot)
  try{return await this.job}finally{this.job=null}
 }
 async update(country,slot){
  const prior=this.state()
  if(prior?.slot>=slot)return
  const config=catalog[country]
  const last=new Map((prior?.feeds||[]).map(f=>[f.url,f]))
  const limit=Math.min(60,Math.floor(240/Math.max(1,config.length)))
  const feeds=await pool(config,3,c=>refresh(c,last.get(c.url),Date.now(),limit))
  const sourcesOk=feeds.filter(f=>f.ok).length
  const lastRun=Date.now()
  const history=[...(prior?.history||[]),[lastRun,sourcesOk,feeds.length]].slice(-288)
  const data={country,slot,lastRun,lastSuccess:sourcesOk?lastRun:prior?.lastSuccess||null,feeds,sourcesOk,history}
  this.sql.exec('INSERT OR REPLACE INTO edition(id,payload) VALUES(1,?)',JSON.stringify(data))
 }
 async read(country,kind,tag){
  const state=this.state()||{country,feeds:[],sourcesOk:0,lastSuccess:null,lastRun:null}
  const etag='"'+country+'-'+state.lastRun+'"'
  if(tag===etag)return new Response(null,{status:304,headers:{etag}})
  const items=merged(state),{feeds,history,...summary}=state
  const info={...summary,sourcesConfigured:catalog[country].length,sourcesFetched:feeds.filter(f=>!f.skipped).length,cached:true,news:items.length}
  const data=kind==='news'?{...info,items}:{...info,history,feeds:feeds.map(({items,etag,modified,...rest})=>({...rest,entries:items?.length||0,hasETag:!!etag,hasLastModified:!!modified}))}
  return Response.json(data,{headers:{etag,'cache-control':'public,max-age=15,must-revalidate','x-aktual-sync':'v1'}})
 }
}
function stub(env,slug){return env.EDITIONS.getByName(slug)}
export default {
 async scheduled(event,env){
  const minute=Math.floor(event.scheduledTime/60000)
  const batch=keys.filter((_,i)=>i%5===minute%5)
  await pool(batch,6,async slug=>{try{await stub(env,slug).run(slug,minute)}catch(e){console.error(slug,e.message.slice(0,100))}})
 },
 async fetch(req,env){
  const u=new URL(req.url)
  if(u.hostname!=='gnk-asg.hr'||!['GET','HEAD'].includes(req.method))return new Response(null,{status:403})
  const m=u.pathname.match(/^\/aktual\/api\/sync\/(news|status)\/([a-z0-9-]+)$/)
  if(!m||!Object.hasOwn(catalog,m[2]))return new Response(null,{status:404})
  return stub(env,m[2]).read(m[2],m[1],req.headers.get('if-none-match'))
 }
}

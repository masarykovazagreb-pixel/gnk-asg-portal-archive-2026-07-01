import {DurableObject} from 'cloudflare:workers'
import devices from './devices.json'
import editions from './assets/izdanja.json'
import old from './editorial.json'
import indexNow from './indexnow.json'
import {release} from './release.js'
export const host='https://gnk-asg.hr', root='/aktual/'
const types={Vijest:'vijesti',Komentar:'komentari',Analiza:'analize',Intervju:'intervjui',Kolumna:'kolumne',Priopćenje:'priopcenja'}
export const sections={Politika:'politika',Gospodarstvo:'biznis',Financije:'biznis',Sport:'sport',Tehnologija:'tehnologija',Kultura:'kultura',Društvo:'drustvo',Zdravlje:'medicina',Znanost:'nauka',Ostalo:'ostalo'}
const portals={'Aktual Media':'','Aktual Radio':'radioaktual','GNK Aktual':'gnk-aktual'}
export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const encode=s=>new TextEncoder().encode(s)
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
const editorialCorrectionUrl='/aktual/analize/od-izvornog-koda-do-javne-nabavke-ko-odredjuje-cenu-a-ko-odgovara-za-sof-5665d77df159/'
const editorialCorrectionId='5665d77df159f5295b650b6bf796dfd2f6d7708d048dd97e1d8a89bdee52929d'
const correctionOldSentenceHash='41b207f8a4ab14c0db8ed8676620d1b0bbdd33cb7338194c86917d533d95d446'
const correctionNewSentence='Poslovni modeli dobavljača softvera mogu uključivati izradu po narudžbi i prenos ugovorenih prava kupcu.'
const busHeroUrl='/aktual/priopcenja/aktual-on-the-road-gnk-asg-explores-a-mobile-radio-tv-and-beverage-campa-008998e0c9f9/'
const busHeroId='008998e0c9f99a5171d28cde918c0bec39ecfc950391ae4e69b52f99a8dfa0d0'
const digestBytes=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('')
function joinPhotos(rows){
 const size=rows.reduce((n,x)=>n+x.data.byteLength,0),b=new Uint8Array(size);let offset=0
 for(const x of rows){const a=new Uint8Array(x.data);b.set(a,offset);offset+=a.length}return b
}
const equalBytes=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i])
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function check(b,message='Neispravan zapis'){if(!b)throw Error(message)}
function string(s,n){check(typeof s==='string'&&s.trim()&&s.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s));return s.trim()}
function photo(data){
 check(data.startsWith('data:image/webp;base64,')&&data.length<=4200000,'WebP do 3 MB')
 let b=bytes(data.slice(23)),v=new DataView(b.buffer),str=String.fromCharCode(...b.slice(0,16))
 // Chromium may wrap an opaque VP8 payload with a color profile.
 if(str.startsWith('RIFF')&&str.slice(8)==='WEBPVP8X'&&v.getUint32(4,true)+8===b.length){
  check(v.getUint32(16,true)===10&&b[20]===32&&String.fromCharCode(...b.slice(30,34))==='ICCP')
  const size=v.getUint32(34,true),offset=38+size+size%2
  check(offset+18<=b.length)
  const clean=new Uint8Array(12+b.length-offset)
  clean.set(b.slice(0,12));clean.set(b.slice(offset),12)
  b=clean;v=new DataView(b.buffer);v.setUint32(4,b.length-8,true)
  str=String.fromCharCode(...b.slice(0,16))
 }
 check(str.startsWith('RIFF')&&str.slice(8,16)==='WEBPVP8 '&&v.getUint32(4,true)+8===b.length&&v.getUint32(16,true)+20+(v.getUint32(16,true)%2)===b.length&&b[23]===157&&b[24]===1&&b[25]===42,'Potrebna je optimizirana WebP slika')
 for(const i of [26,28])check(v.getUint16(i,true)>0&&v.getUint16(i,true)<=1600)
 return b
}
export async function authorize(req){
 const key=req.headers.get('x-device'),t=req.headers.get('x-time')
 const user=devices.find(d=>d.key===key&&d.until>Date.now())
 if(!user||!(Math.abs(Date.now()-Number(t))<120000))return null
 const body=await req.text()
 if(body.length>16000000)return null
 const pub=await crypto.subtle.importKey('spki',bytes(key),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,bytes(req.headers.get('x-signature')),encode('aktual-v2\n'+t+'\n'+body)))return null
 const parsed=JSON.parse(body)
 if(user.session&&(!user.agent||user.batchOnly)&&parsed.action!=='status'&&!user.approved?.includes(await hash(body)))return null
 return {data:parsed,agent:!!user.agent,admin:user.admin===true,device:await hash(key)}
}
export class Press extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);this.db=ctx.storage.sql
  this.db.exec('CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY,url TEXT UNIQUE,headline TEXT UNIQUE,digest TEXT UNIQUE,at INTEGER,meta TEXT,body TEXT,device TEXT,idx INTEGER DEFAULT 0,hidden INTEGER DEFAULT 0)')
  this.db.exec('CREATE TABLE IF NOT EXISTS photos(id TEXT,n INTEGER,data BLOB,PRIMARY KEY(id,n))')
  const upgrade=!this.db.exec("SELECT name FROM sqlite_master WHERE name='retries'").toArray().length
  this.db.exec('CREATE TABLE IF NOT EXISTS retries(url TEXT PRIMARY KEY,due INTEGER,attempt INTEGER)')
  if(upgrade)this.db.exec('INSERT OR IGNORE INTO retries SELECT url,at+300000,1 FROM posts WHERE idx=429 AND hidden=0')
 }
 list(){return this.db.exec('SELECT meta,idx FROM posts WHERE at<=? AND hidden=0 ORDER BY at DESC',Date.now()).toArray().map(r=>({...JSON.parse(r.meta),idx:r.idx}))}
 read(url){return this.db.exec('SELECT body FROM posts WHERE url=? AND at<=? AND hidden=0',url,Date.now()).toArray()[0]?.body}
 image(id,n){return this.db.exec('SELECT data FROM photos JOIN posts USING(id) WHERE id=? AND n BETWEEN ? AND ? AND at<=? AND hidden=0 ORDER BY n',id,n*10,n*10+9,Date.now()).toArray().map(r=>r.data)}
 async submit({data:d,agent,device,admin}){
  if(d.action==='status'){
   const pending=this.db.exec('SELECT min(due) t FROM retries').one().t
   if(pending&&!await this.ctx.storage.getAlarm())await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,pending))
   return this.db.exec('SELECT meta,idx,hidden,due FROM posts LEFT JOIN retries USING(url) WHERE device=? OR ?=1 ORDER BY at DESC LIMIT 500',device,admin?1:0).toArray().map(r=>({...JSON.parse(r.meta),idx:r.idx,hidden:r.hidden,retry:r.due}))
  }
  if(d.action==='correctAttribution'){
   check(d.url===editorialCorrectionUrl&&d.id===editorialCorrectionId&&d.reviewed===true,'Neispravna ili nepotvrđena urednička ispravka')
   const select=()=>this.db.exec('SELECT id,meta,body FROM posts WHERE url=? AND id=? AND (device=? OR ?=1) AND hidden=0 AND at<=?',editorialCorrectionUrl,editorialCorrectionId,device,admin?1:0,Date.now()).toArray()[0]
   const before=select();check(before,'Provjerite ovlasti ili dostupnost članka')
   const detail=JSON.parse(before.body)
   check(detail.url===editorialCorrectionUrl&&typeof detail.body==='string'&&await hash(detail.title+'\n'+detail.body)===editorialCorrectionId,'Neispravan ili već ispravljen zapis')
   const matches=[]
   for(const m of detail.body.matchAll(/[^.!?\n]+[.!?]/gu)){
    const sentence=m[0].trim();if(await hash(sentence)===correctionOldSentenceHash)matches.push({start:m.index+m[0].indexOf(sentence),length:sentence.length})
   }
   check(matches.length===1,'Neispravna ili već ispravljena rečenica')
   const {start,length}=matches[0],oldBodyHash=await hash(detail.body),next=detail.body.slice(0,start)+correctionNewSentence+detail.body.slice(start+length),newBodyHash=await hash(next)
   detail.body=next
   this.ctx.storage.transactionSync(()=>{
    const present=select();check(present&&present.meta===before.meta&&present.body===before.body,'Neispravna ili već ispravljena rečenica')
    this.db.exec('CREATE TABLE IF NOT EXISTS editorial_corrections(id INTEGER PRIMARY KEY AUTOINCREMENT,url TEXT NOT NULL,old_sha TEXT NOT NULL,new_sha TEXT NOT NULL,device TEXT NOT NULL,at INTEGER NOT NULL)')
    this.db.exec('UPDATE posts SET body=? WHERE id=?',JSON.stringify(detail),editorialCorrectionId)
    this.db.exec('INSERT INTO editorial_corrections(url,old_sha,new_sha,device,at) VALUES(?,?,?,?,?)',editorialCorrectionUrl,oldBodyHash,newBodyHash,device,Date.now())
   })
   return {url:editorialCorrectionUrl,date:detail.date,corrected:true}
  }
  if(d.action==='replaceHero'){
   check(d.url===busHeroUrl&&d.id===busHeroId&&typeof d.expectedHero==='string'&&/^[a-f0-9]{64}$/.test(d.expectedHero),'Neispravna ciljana slika')
   check(d.reviewed===true,'Potvrdite prava i zamjenu naslovne slike')
   const alt=string(d.caption,200),credit=string(d.credit,200),replacement=photo(d.photo)
   const select=()=>this.db.exec('SELECT id,meta,body FROM posts WHERE url=? AND id=? AND (device=? OR ?=1) AND hidden=0 AND at<=?',busHeroUrl,busHeroId,device,admin?1:0,Date.now()).toArray()[0]
   const photos=()=>this.db.exec('SELECT n,data FROM photos WHERE id=? AND n BETWEEN 0 AND 9 ORDER BY n',busHeroId).toArray()
   const before=select();check(before,'Provjerite ovlasti ili dostupnost članka')
   const existing=joinPhotos(photos());check(existing.length&&await digestBytes(existing)===d.expectedHero,'Neispravna ili promijenjena naslovna slika. Osvježite nadzor.')
   const newDigest=await digestBytes(replacement);check(newDigest!==d.expectedHero,'Neispravna zamjena: slika je ista')
   const meta=JSON.parse(before.meta),detail=JSON.parse(before.body)
   const basePath=root+'slike/'+busHeroId+'-0.webp';const validPath=x=>x===basePath||new RegExp('^'+basePath.replaceAll('.','\\.')+'\\?v=[a-f0-9]{64}$').test(x)
   check(meta.url===busHeroUrl&&detail.url===busHeroUrl&&meta.images?.length&&detail.images?.length&&validPath(meta.images[0].path)&&meta.images[0].path===detail.images[0].path&&d.expectedPath===meta.images[0].path,'Neispravan postojeći zapis naslovne slike')
   for(const a of [meta,detail])a.images[0]={...a.images[0],path:basePath+'?v='+newDigest,alt,credit}
   this.ctx.storage.transactionSync(()=>{
    const present=select();check(present&&present.meta===before.meta&&present.body===before.body&&equalBytes(joinPhotos(photos()),existing),'Neispravna ili promijenjena naslovna slika. Osvježite nadzor.')
    this.db.exec('CREATE TABLE IF NOT EXISTS hero_revisions(id INTEGER PRIMARY KEY AUTOINCREMENT,url TEXT NOT NULL,old_sha TEXT NOT NULL,new_sha TEXT NOT NULL,device TEXT NOT NULL,at INTEGER NOT NULL)')
    this.db.exec('DELETE FROM photos WHERE id=? AND n BETWEEN 0 AND 9',busHeroId)
    for(let j=0;j<replacement.length;j+=900000)this.db.exec('INSERT INTO photos VALUES(?,?,?)',busHeroId,j/900000,replacement.slice(j,j+900000).buffer)
    this.db.exec('UPDATE posts SET meta=?,body=? WHERE id=?',JSON.stringify(meta),JSON.stringify(detail),busHeroId)
    this.db.exec('INSERT INTO hero_revisions(url,old_sha,new_sha,device,at) VALUES(?,?,?,?,?)',busHeroUrl,d.expectedHero,newDigest,device,Date.now())
   })
   return {url:busHeroUrl,oldHero:d.expectedHero,newHero:newDigest,hero:meta.images[0],date:meta.date}
  }
  if(d.action==='withdraw'){
   this.db.exec('UPDATE posts SET hidden=1 WHERE url=? AND (device=? OR ?=1)',d.url,device,admin?1:0)
   const withdrawn=this.db.exec('SELECT changes() n').one().n
   if(withdrawn)this.db.exec('DELETE FROM retries WHERE url=?',d.url)
   return {withdrawn}
  }
  check(!d.action||d.action==='publish')
  const title=string(d.title,180),body=string(d.body,40000),country=d.country||'hrvatska',type=d.type||'Komentar',section=d.section||'Ostalo',portal=d.portal||'Aktual Media'
  check(Object.hasOwn(editions,country)&&Object.hasOwn(types,type)&&Object.hasOwn(sections,section)&&Object.hasOwn(portals,portal))
  const lang=d.lang||editions[country].lang
  check([editions[country].lang,'en'].includes(lang)&&norm(title)&&norm(body))
  const ai=agent||d.ai===true
  check(d.reviewed===true||ai&&d.rights===true,'Potvrdite prava')
  const sources=[...new Set(d.sources||[])].map(s=>{const u=new URL(string(s,1500));check(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password);return u.href})
  check(sources.length<=15&&(!ai||sources.length),'Provjerite izvore')
  const id=await hash(title+'\n'+body),digest=await hash(norm(body))
  const slug=title.toLowerCase().replaceAll('đ','dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,72).replace(/^-+|-+$/g,'')||'objava'
  const url=root+types[type]+'/'+slug+'-'+id.slice(0,12)+'/'
  const at=d.schedule?Date.parse(d.schedule):Date.now()
  check(Number.isSafeInteger(at)&&at>=Date.now()-120000&&at<Date.now()+366*86400000,'Neispravno vrijeme')
  const files=[{photo:d.photo,caption:d.caption,credit:d.credit},...(d.more||[])]
  check(files.length<=6)
  const images=files.map((f,n)=>({path:root+'slike/'+id+'-'+n+'.webp',alt:string(f.caption||title,200),credit:f.credit?string(f.credit,200):''}))
  const blobs=files.map(f=>photo(f.photo))
  const subtitle=d.subtitle?string(d.subtitle,500):''
  const description=string(d.description||(subtitle||body).slice(0,160),320)
  const tags=[...new Set(['#NerminSefic','#GNKASG','#AktualMedia','#'+section,...string(d.tags||'#AktualMedia',500).split(/[ ,]+/).filter(Boolean).map(t=>'#'+t.replace(/[^\p{L}\p{N}_]/gu,''))])]
  const author=ai?'Aktual Media':string(d.author||'Nermin Sefić',120)
  const meta={url,title,description,lang,country,portal,type,section,route:sections[section],home:portals[portal],date:new Date(at).toISOString(),images,featured:!!d.featured,urgent:!!d.urgent,front:d.front!==false,release,ai}
  let englishBrief
  if(d.englishBrief){
   check(lang==='hr'&&country==='hrvatska'&&Array.isArray(d.englishBrief)&&d.englishBrief.length===4&&sources.length>0&&ai,'Provjerite engleski sažetak')
   englishBrief=d.englishBrief.map((s,i)=>string(s,[180,64,900,900][i]))
   check(norm(englishBrief[0])!==norm(title)&&norm(englishBrief[2])!==norm(englishBrief[3]),'Duplikat engleskog teksta')
   meta.englishBrief=englishBrief.slice(0,2)
  }
  const aiGovernance=ai?{role:'deployer',usedAI:true,publicInterest:true,disclosure:{visible:true,text:'Tekst je izradila umjetna inteligencija na temelju navedenih izvora. Nije prošao ljudsku uredničku provjeru.'},...(agent&&d.aiGovernance?d.aiGovernance:{})}:null
  check(JSON.stringify(aiGovernance).length<5000)
  const detail={...meta,englishBrief,aiGovernance,subtitle,body,author,sources,tags,keywords:string(d.keywords||title,500),seo:string(d.seo||title,180)}
  check(!old.some(a=>norm(a.title)===norm(title)||a.url===url||norm(a.paragraphs.join(' '))===norm(body)),'Duplikat')
  check(!this.db.exec('SELECT id FROM posts WHERE headline=? OR digest=?',norm(title),digest).toArray().length,'Duplikat naslova ili teksta')
  const next=await this.ctx.storage.getAlarm()
  await this.ctx.storage.setAlarm(Math.min(next||Infinity,Math.max(Date.now()+15000,at)))
  this.ctx.storage.transactionSync(()=>{
   this.db.exec('INSERT INTO posts(id,url,headline,digest,at,meta,body,device) VALUES(?,?,?,?,?,?,?,?)',id,url,norm(title),digest,at,JSON.stringify(meta),JSON.stringify(detail),device)
   blobs.forEach((b,n)=>{for(let j=0;j<b.length;j+=900000)this.db.exec('INSERT INTO photos VALUES(?,?,?)',id,n*10+j/900000,b.slice(j,j+900000).buffer)})
  })
  return meta
 }
 async alarm(){
  if(release==='local')return
  const rows=this.db.exec('SELECT posts.url,posts.meta,coalesce(attempt,0) attempt FROM posts LEFT JOIN retries USING(url) WHERE hidden=0 AND at<=? AND (idx=0 OR due<=?) LIMIT 100',Date.now(),Date.now()).toArray()
  if(rows.length){
   const key=indexNow.key
   const r=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({host:'gnk-asg.hr',key,keyLocation:host+root+key+'.txt',urlList:rows.flatMap(x=>[host+x.url,...JSON.parse(x.meta).images.map((_,n)=>host+x.url+'slika-'+(n+1)+'/')])}),signal:AbortSignal.timeout(10000)}).catch(()=>null)
   const status=r?.status||503
   const wait=r?.headers.get('retry-after')
   const after=wait?(Number(wait)*1000||Date.parse(wait)-Date.now()||0):0
   this.ctx.storage.transactionSync(()=>{
    for(const row of rows){
     this.db.exec('UPDATE posts SET idx=? WHERE url=?',status,row.url)
     if((status===429||status>=500)&&row.attempt<5){
      const due=Math.ceil((Date.now()+Math.max(after,300000*2**row.attempt))/60000)*60000
      this.db.exec('INSERT OR REPLACE INTO retries VALUES(?,?,?)',row.url,due,row.attempt+1)
     }else this.db.exec('DELETE FROM retries WHERE url=?',row.url)
    }
   })
  }
  const next=this.db.exec('SELECT min(t) t FROM (SELECT min(at) t FROM posts WHERE idx=0 AND hidden=0 UNION ALL SELECT min(due) FROM retries)').one().t
  if(next)await this.ctx.storage.setAlarm(Math.max(Date.now()+15000,next))
 }
}

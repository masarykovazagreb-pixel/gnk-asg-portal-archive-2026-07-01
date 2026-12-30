import {XMLParser, XMLValidator} from 'fast-xml-parser'
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'@',parseTagValue:false,processEntities:false,removeNSPrefix:true})
const array=x=>x==null?[]:Array.isArray(x)?x:[x]
function clean(x){
 const raw=String(x?.['#text']??x??'')
 return raw.replace(/&(amp|quot|apos|lt|gt|#\d+|#x[0-9a-f]+);/gi,(_,e)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[e]??String.fromCodePoint(Math.min(1114111,parseInt(e.slice(e[1]==='x'?2:1),e[1]==='x'?16:10)||32)))).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
}
function url(raw){
 try{const u=new URL(clean(raw));if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.href.length>1600)return ''
 u.hash='';for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid)/i.test(k))u.searchParams.delete(k)
 return u.href}catch{return ''}
}
// Only the explicitly configured nonstandard formats are normalized.
export function sourceDate(raw,config={}){
 const value=clean(raw)
 if(config.dateFormat==='wp-cyrillic'){
  const months={'Јан':'Jan','Феб':'Feb','Мар':'Mar','Апр':'Apr','Мау':'May','Мај':'May','Јун':'Jun','Јул':'Jul','Ауг':'Aug','Авг':'Aug','Сеп':'Sep','Оцт':'Oct','Окт':'Oct','Нов':'Nov','Дец':'Dec'}
  const m=value.match(/^\p{L}{3}, (\d{1,2}) (\p{L}{3}) (\d{4}) (\d{2}:\d{2}:\d{2}) ([+-]\d{4})$/u)
  if(m&&months[m[2]])return Date.parse(m[1]+' '+months[m[2]]+' '+m[3]+' '+m[4]+' '+m[5])
 }
 if(config.dateFormat==='cbbh-local'){
  const m=value.match(/^(\d{2})\.(\d{2})\.(\d{4}) 00:00:00$/)
  if(!m)return NaN
  const target=Date.UTC(+m[3],+m[2]-1,+m[1])
  const d=new Date(target)
  if(d.getUTCDate()!==+m[1]||d.getUTCMonth()!==+m[2]-1)return NaN
  // CBBH supplies a date-only value. Europe/Sarajevo local midnight,
  // and explicit day precision below, avoid inventing a publication time.
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Sarajevo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d)
  const hour=Number(parts.find(p=>p.type==='hour')?.value),minute=Number(parts.find(p=>p.type==='minute')?.value)
  return target-(hour*60+minute)*60000
 }
 return Date.parse(value)
}
export function matchesCity(title,scope){
 if(scope==='official-city')return true
 return /banja[\s-]*luk|banjaluk|banjalu[cčć]|бања[\s-]*лук|бањалук|бањалуч/iu.test(title)
}
export function parse(text,now,config={}){
 if(/<!ENTITY/i.test(text)||XMLValidator.validate(text)!==true)throw Error('xml')
 const doc=parser.parse(text)
 const channel=doc.rss?.channel??doc.RDF??doc.feed
 if(!channel)throw Error('format')
 const items=[]
 for(const raw of array(channel.entry??channel.item)){
  const title=clean(raw.title).slice(0,320)
  let link=url(array(raw.link).map(a=>a?.['@href']&&(!a['@rel']||a['@rel']==='alternate')?a['@href']:a).find(a=>url(a)))
  if(config.httpsUpgrade&&link.startsWith('http:')){
   const candidate=link.replace(/^http:/,'https:')
   if(samePublisher(candidate,config.url))link=candidate
  }
  const ts=sourceDate(raw.pubDate??raw.published??raw.date??raw.updated,config)
  if(!title||!link||!Number.isFinite(ts)||ts>now+3600000||ts<now-7*86400000)continue
  const files=[...array(raw.thumbnail),...array(raw.content),...array(raw.enclosure)]
  const img=files.find(t=>t?.['@url']&&!/audio|video/.test(t['@type']||''))
  const image=url(img?.['@url']||String(raw.description||'').match(/<img[^>]*src=["'](https?:[^"']+)/i)?.[1])
  items.push({title,link,date:new Date(ts).toISOString(),image:image.startsWith('https:')&&image.length<500?image:null})
 }
 if(!items.length)throw Error('no_fresh_entries')
 return items.sort((a,b)=>b.date.localeCompare(a.date))
}
export function merged(state){
 const links=new Set(),titles=new Set(),items=[]
 for(const f of state.feeds)for(const item of f.items||[]){
  if(f.linkOnly && !samePublisher(item.link,f.url))continue
  const k=item.title.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'')
  if(!k||titles.has(k)||links.has(item.link))continue
  links.add(item.link);titles.add(k)
  const publicItem=f.linkOnly?{title:item.title,link:item.link,date:item.date,image:null}:item
  const cityMetadata=f.cityScope?{cityScope:f.cityScope,city:matchesCity(item.title,f.cityScope)?'banja-luka':null,...(f.datePrecision?{datePrecision:f.datePrecision}:{})}:{}
  items.push({...publicItem,...cityMetadata,id:item.link,sourceId:f.url,sourceName:f.name,sourceUrl:new URL(f.url).origin,language:f.language,category:f.category,country:state.country})
 }
 return items.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,300)
}
async function limited(response){
 const reader=response.body.getReader(),chunks=[]
 let n=0
 while(true){const {done,value}=await reader.read();if(done)break
 if((n+=value.length)>2500000){await reader.cancel();throw Error('size')}
 chunks.push(value)}
 const bytes=new Uint8Array(n);let offset=0
 for(const value of chunks){bytes.set(value,offset);offset+=value.length}
 const type=response.headers.get('content-type')||''
 const encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be':/charset\s*=\s*utf-16be/i.test(type)?'utf-16be':/charset\s*=\s*utf-16(?:le)?/i.test(type)?'utf-16le':'utf-8'
 return new TextDecoder(encoding).decode(bytes)
}
function samePublisher(link,feed){
 try{const a=new URL(link),b=new URL(feed);return a.protocol==='https:'&&a.hostname===b.hostname&&!a.username&&!a.password&&a.port===b.port}catch{return false}
}
export async function refresh(config,prior={},now=Date.now(),limit=15,request=fetch){
 if(prior.next>now)return {...prior,ok:false,skipped:true}
 const row={...prior,...config,attempt:now,skipped:false,ok:false,http:0}
 try{
  const headers={Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml','User-Agent':'AktualMediaRSS/1.0 (+https://gnk-asg.hr/aktual/)'}
  if(prior.etag)headers['If-None-Match']=prior.etag
  if(prior.modified)headers['If-Modified-Since']=prior.modified
  const res=await request(config.url,{headers,signal:AbortSignal.timeout(11000),redirect:'manual',cache:'no-store'})
  row.http=res.status
  if(res.status===304&&prior.items?.length){
   if(Date.parse(prior.items[0].date)<now-604800000)throw Error('stale')
  }else{
   if(res.status===429){
    const val=res.headers.get('retry-after')
    row.retry=val?(Number(val)>0?now+Number(val)*1000:Date.parse(val)):0
   }
   if(!res.ok){await res.body?.cancel();throw Error('http')}
   const body=await limited(res)
   let fresh=parse(body,now,config)
   if(config.linkOnly){
    fresh=fresh.filter(t=>samePublisher(t.link,config.url)).map(({title,link,date})=>({title,link,date,image:null}))
    if(!fresh.length)throw Error('no_fresh_entries')
   }
   if(config.match){
    const hits=fresh.filter(t=>t.title.toLowerCase().includes(config.match.toLowerCase()))
    if(!hits.length)throw Error('no_fresh_entries')
    fresh=hits
   }
   row.items=fresh.slice(0,limit)
   row.etag=res.headers.get('etag');row.modified=res.headers.get('last-modified')
  }
  return {...row,ok:true,failures:0,lastSuccess:now,next:0,retry:0,error:null}
 }catch(e){
  row.failures=(prior.failures||0)+1
  row.error=['http','xml','format','stale','size','no_fresh_entries'].includes(e.message)?e.message:'network_or_parse'
  row.next=Math.max(row.retry||0,now+Math.min(21600000,(row.http===429?600000:300000)*2**Math.min(6,row.failures-1)))
  return row
 }
}
export async function pool(values,count,fn){
 let i=0
 const result=[]
 await Promise.all(Array.from({length:Math.min(count,values.length)},async()=>{while(i<values.length){const j=i++;result[j]=await fn(values[j],j)}}))
 return result
}

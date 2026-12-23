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
export function parse(text,now,config={}){
 if(/<!ENTITY/i.test(text)||XMLValidator.validate(text)!==true)throw Error('xml')
 const doc=parser.parse(text)
 const channel=doc.rss?.channel??doc.RDF??doc.feed
 if(!channel)throw Error('format')
 const items=[]
 for(const raw of array(channel.entry??channel.item)){
  const title=clean(raw.title).slice(0,320)
  const link=url(array(raw.link).map(a=>a?.['@href']&&(!a['@rel']||a['@rel']==='alternate')?a['@href']:a).find(a=>url(a)))
  const ts=Date.parse(clean(raw.pubDate??raw.published??raw.date??raw.updated))
  if(!title||!link||!Number.isFinite(ts)||ts>now+3600000||ts<now-7*86400000)continue
  if(config.linkOnly&&(!eligibleLink(link,config)||excludedCategory(raw.category,config)))continue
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
  if(f.linkOnly && !eligibleLink(item.link,f))continue
  const k=item.title.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'')
  if(!k||titles.has(k)||links.has(item.link))continue
  links.add(item.link);titles.add(k)
  const publicItem=f.linkOnly?{title:item.title,link:item.link,date:item.date,image:null}:item
  items.push({...publicItem,id:item.link,sourceId:f.url,sourceName:f.name,sourceUrl:new URL(f.url).origin,language:f.language,category:f.category,country:state.country})
 }
 return items.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,300)
}
async function limited(response){
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let n=0,s=''
 while(true){const {done,value}=await reader.read();if(done)break
 if((n+=value.length)>2500000){await reader.cancel();throw Error('size')}
 s+=decoder.decode(value,{stream:true})}
 return s+decoder.decode()
}
function samePublisher(link,feed){
 try{const a=new URL(link),b=new URL(feed);return a.protocol==='https:'&&a.hostname===b.hostname&&!a.username&&!a.password&&a.port===b.port}catch{return false}
}
// Optional source-specific rights filters. Generic feeds keep their old behavior.
const folded=value=>clean(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
function excludedCategory(raw,config){
 const excluded=(config.excludeCategories||[]).map(folded)
 return excluded.length>0&&array(raw).some(category=>excluded.includes(folded(category?.['@term']??category)))
}
function eligibleLink(link,config){
 if(!samePublisher(link,config.url))return false
 try{
  const path=decodeURIComponent(new URL(link).pathname).toLowerCase()
  if(config.linkPathPrefix&&!path.startsWith(config.linkPathPrefix))return false
  return !(config.excludePathPrefixes||[]).some(prefix=>path.startsWith(prefix)||path===prefix.replace(/\/$/,''))
 }catch{return false}
}
const rightsPolicy=source=>JSON.stringify([!!source.linkOnly,source.linkPathPrefix??null,source.excludePathPrefixes??[],source.excludeCategories??[]])
const linkRows=(items,config)=>items.filter(t=>eligibleLink(t.link,config)).map(({title,link,date})=>({title,link,date,image:null}))
export async function refresh(config,prior={},now=Date.now(),limit=15,request=fetch){
 // Never retain validators, retry timers or unclassified last-good entries
 // across a newly introduced source restriction.
 if(config.linkOnly&&prior.url&&rightsPolicy(config)!==rightsPolicy(prior))prior={}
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
   if(config.linkOnly){
    row.items=linkRows(prior.items,config)
    if(!row.items.length)throw Error('no_fresh_entries')
   }
  }else{
   if(res.status===429){
    const val=res.headers.get('retry-after')
    row.retry=val?(Number(val)>0?now+Number(val)*1000:Date.parse(val)):0
   }
   if(!res.ok){await res.body?.cancel();throw Error('http')}
   const body=await limited(res)
   let fresh=parse(body,now,config)
   if(config.linkOnly){
    fresh=linkRows(fresh,config)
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

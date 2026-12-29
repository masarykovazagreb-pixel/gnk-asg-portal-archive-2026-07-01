const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export function cityItems(data,now=Date.now()){
 if(data?.country!=='bih'||!Number.isSafeInteger(data.lastRun)||data.lastRun<now-600000||data.lastRun>now+60000||!Array.isArray(data.items))return []
 const seen=new Set(),out=[]
 for(const x of data.items){
  if(x?.country!=='bih'||x.city!=='banja-luka'||typeof x.title!=='string'||!x.title.trim()||typeof x.sourceName!=='string'||!x.sourceName.trim())continue
  const date=Date.parse(x.date)
  if(!Number.isFinite(date)||date<now-604800000||date>now+60000)continue
  try{
   const u=new URL(x.link),source=new URL(x.sourceUrl)
   if(u.protocol!=='https:'||u.username||u.password||u.href.length>1600||u.origin!==source.origin||seen.has(u.href))continue
   seen.add(u.href);out.push({title:x.title.slice(0,320),link:u.href,source:x.sourceName.slice(0,140),date:new Date(date).toISOString()})
  }catch{}
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30)
}
export async function readCityItems(env,now=Date.now()){
 try{
  const r=await env.SYNC.fetch('https://gnk-asg.hr/aktual/api/sync/news/bih',{signal:AbortSignal.timeout(3200)})
  return r.ok?cityItems(await r.json(),now):[]
 }catch{return []}
}
export function citySourcesHtml(items){
 const list=items.length?'<ul>'+items.map(x=>'<li><a href="'+esc(x.link)+'" rel="noopener noreferrer">'+esc(x.title)+'</a> <small>· '+esc(x.source)+' · '+esc(x.date.slice(0,10))+'</small></li>').join('')+'</ul>':'<p role="status">Svježe lokalne poveznice trenutačno nisu dostupne.</p>'
 return '<section><h2>Izvori iz Banje Luke</h2><p>Naslovi izdavača s izravnim poveznicama na izvornike.</p>'+list+'<p><a href="/aktual/api/rss/city/banja-luka">RSS Banja Luka</a></p></section>'
}
export function cityRss(items){
 const url='https://gnk-asg.hr/aktual/?city=banja-luka'
 return '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Aktual Media · Banja Luka</title><link>'+esc(url)+'</link><description>Poveznice na lokalne izvore</description>'+items.map(x=>'<item><title>'+esc(x.title)+'</title><link>'+esc(x.link)+'</link><guid isPermaLink="true">'+esc(x.link)+'</guid><pubDate>'+new Date(x.date).toUTCString()+'</pubDate><source url="'+esc(new URL(x.link).origin)+'">'+esc(x.source)+'</source></item>').join('')+'</channel></rss>'
}

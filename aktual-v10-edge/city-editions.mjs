// City navigation and local edition: use existing /aktual/ paths, never a new portal.
const root='/aktual/', host='https://gnk-asg.hr', slug='banja-luka', route=root+'?city='+slug
const labels={zagreb:'Zagreb',split:'Split',rijeka:'Rijeka',osijek:'Osijek',sarajevo:'Sarajevo',beograd:'Beograd',ljubljana:'Ljubljana',skopje:'Skoplje',pristina:'Priština',podgorica:'Podgorica','banja-luka':'Banja Luka',budapest:'Budimpešta',roma:'Rim',sofia:'Sofija',bucuresti:'Bukurešt',nairobi:'Nairobi',jakarta:'Jakarta','new-york':'New York','sao-paulo':'São Paulo',sydney:'Sydney',singapore:'Singapur',cairo:'Kairo',tokyo:'Tokio',beijing:'Peking'}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const cityNavCSS='.am-city-nav{max-width:1240px;margin:12px auto;padding:10px 16px;box-sizing:border-box;background:#14151b;border:1px solid #31333c;border-radius:12px;color:#fafafa;font:14px/1.45 system-ui}.am-city-nav strong{display:block;color:#ff8995;letter-spacing:.08em;margin-bottom:8px}.am-city-nav>div{display:flex;flex-wrap:wrap;gap:8px}.am-city-nav a{border:1px solid #414958;border-radius:18px;padding:7px 12px;color:#fafafa;text-decoration:none}.am-city-nav a:hover,.am-city-nav a[aria-current="page"]{border-color:#f75165;background:#28191f;color:#ff8995}.am-city-nav a:focus-visible{outline:2px solid #ff8995;outline-offset:2px}@media(max-width:650px){.am-city-nav{margin:12px 16px;padding:10px}.am-city-nav>div{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;scroll-snap-type:x proximity;padding-bottom:5px}.am-city-nav a{font-size:13px;flex:0 0 auto;scroll-snap-align:start}}'
// Same brand tokens and masthead measurements as the existing .pl-header.
export const cityChromeCSS='.am-shared-masthead{--am-bg:#0a0000;--am-red:#e10600;--am-red-d:#8b0000;--am-red-l:#ff2a2a;--am-text:#f0f0f0;box-sizing:border-box;width:100%;margin:0;padding:0;background:linear-gradient(180deg,rgba(10,0,0,.98),rgba(10,0,0,.92));border-bottom:2px solid var(--am-red);box-shadow:0 4px 24px rgba(225,6,0,.1);color:var(--am-text);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.am-shared-masthead *{box-sizing:border-box}.am-shared-inner{max-width:1400px;margin:auto;padding:14px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px}.am-shared-brand{display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none;min-width:0}.am-shared-brand:focus-visible,.am-shared-links a:focus-visible{outline:2px solid #ff8995;outline-offset:2px}.am-shared-logo{width:42px;height:42px;border-radius:10px;background:linear-gradient(135deg,var(--am-red),var(--am-red-d));display:flex;align-items:center;justify-content:center;flex:none;font-size:22px;font-weight:900;color:#fff;box-shadow:0 0 20px rgba(225,6,0,.3)}.am-shared-wordmark{display:block;color:var(--am-text);font-size:20px;font-weight:900;letter-spacing:-.5px;text-transform:uppercase;background:linear-gradient(90deg,var(--am-text),var(--am-red-l));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}.am-shared-subtitle{display:block;font-size:10px;color:#999;letter-spacing:.3px;margin-top:1px;line-height:1.35}.am-shared-badge{display:flex;align-items:center;gap:10px;padding:6px 14px;border-radius:20px;background:rgba(225,6,0,.1);border:1px solid rgba(225,6,0,.25);font-size:12px;font-weight:700;color:#fafafa}.am-shared-links{max-width:1400px;margin:0 auto;padding:10px 24px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.am-shared-links a{padding:5px 12px;border-radius:14px;font-size:12px;white-space:nowrap;background:rgba(255,255,255,.04);color:#ddd;text-decoration:none;border:1px solid rgba(255,255,255,.14)}.am-shared-links a:hover{border-color:var(--am-red)}@media(max-width:650px){.am-shared-inner{padding:10px 14px;gap:6px}.am-shared-subtitle{max-width:205px}.am-shared-badge{padding:5px 9px}.am-shared-links{padding:8px 14px;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}.am-shared-links a{flex:none}}'
export function cityMasthead(key){
 const name=labels[key]||'Aktual Media'
 return '<header class="am-shared-masthead" data-am-shared-masthead><div class="am-shared-inner"><a class="am-shared-brand" href="/aktual/" aria-label="Aktual Media — naslovnica"><span class="am-shared-logo" aria-hidden="true">A</span><span><span class="am-shared-wordmark">AKTUAL MEDIA</span><span class="am-shared-subtitle">Nermin Sefić · GNK ASG d.o.o. Zagreb · GNK Dinamo Ltd Boulder</span></span></a><span class="am-shared-badge">'+esc(name)+'</span></div><nav class="am-shared-links" aria-label="Glavna navigacija"><a href="/aktual/">Naslovnica i izdanja</a><a href="/aktual/?country=bih">BiH</a><a href="/aktual/izvori-uzivo/">Izvori uživo</a><a href="/aktual/arhiva/">Arhiva</a><a href="/aktual/radioaktual">Aktual Radio</a></nav></header>'
}
export function cityLinks(pages){
 const found=new Map([[slug,route]])
 for(const key of Object.keys(pages)){
   const m=key.match(/^\/aktual\/\?city=([a-z0-9-]+)$/)
   if(m)found.set(m[1],key)
 }
 for(const key of Object.keys(pages)){
   const m=key.match(/^\/aktual\/kanal\/([a-z0-9-]+)$/)
   if(m&&!found.has(m[1]))found.set(m[1],key)
 }
 return [...found].map(([key,href])=>({key,href,label:labels[key]||key}))
}
export function cityNav(pages,current=''){
 const active=current.startsWith(root+'?city=')?current.slice((root+'?city=').length):current.startsWith(root+'kanal/')?current.slice((root+'kanal/').length):''
 return '<nav class="am-city-nav" data-am-city-nav aria-label="Gradska izdanja"><strong>AKTUAL · GRADSKA IZDANJA</strong><div>'+cityLinks(pages).map(c=>'<a href="'+esc(c.href)+'"'+(c.key===active?' aria-current="page"':'')+'>'+esc(c.label)+'</a>').join('')+'</div></nav>'
}
// Curate exact own canonical IDs; an entity-wide or BiH article must never be shown as city news.
// The local collection stays explicitly empty until a confirmed, reviewed nonpolitical city article is available.
const localURLs=new Set([])
const regionalURLs=new Set([
 '/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/',
 '/aktual/analize/robna-razmjena-republike-srpske-dosegla-6-45-milijardi-eura-uvoz-raste-b-1bec15458642/',
 '/aktual/analize/instant-placanja-u-bih-345-896-transakcija-u-novembru-ali-hoce-li-firme-820759dd7ded/'
])
function selected(rows,urls,now){
 const found=new Map()
 for(const a of Array.isArray(rows)?rows:[]){
   if(!a||!urls.has(a.url)||!a.front||a.country!=='bih'||a.portal!=='Aktual Media'||typeof a.title!=='string'||!a.title.trim()||!Number.isFinite(Date.parse(a.date))||Date.parse(a.date)>now||found.has(a.url))continue
   found.set(a.url,a)
 }
 return [...found.values()].sort((a,b)=>b.date.localeCompare(a.date))
}
function card(a){
 const image=a.images?.[0]?.path
 const validImage=typeof image==='string'&&/^\/aktual\/slike\/[a-f0-9]{64}-[0-5]\.webp$/.test(image)
 return '<a href="'+esc(a.url)+'" lang="'+esc(a.lang||'bs')+'">'+(validImage?'<img src="'+esc(image)+'" alt="" loading="lazy">':'')+'<span><small>'+esc(a.type||'Analiza')+' · '+esc(a.date.slice(0,10))+' · Aktual Media</small>'+esc(a.title)+'</span></a>'
}
const strip=rows=>'<section class="am-own"><div><strong>AKTUAL MEDIA</strong><a href="/aktual/arhiva/">Arhiva ↗</a></div><div class="am-strip">'+rows.map(card).join('')+'</div></section>'

// Exact candidate sources from aktual-sync catalog candidate 088fe26c. No publisher
// has an independently confirmed reuse review yet: default is an empty allowlist.
// Never treat source-scope metadata, feed availability or a recent cycle as rights approval.
export const localSourceCatalog=Object.freeze({
 'https://www.banjaluka.rs.ba/feed/':{name:'Grad Banja Luka',scope:'official-city',host:'banjaluka.rs.ba'},
 'https://www.glassrpske.com/lat/rss/najnovije':{name:'Glas Srpske',scope:'regional',host:'glassrpske.com'},
 'https://www.rtrs.tv/vijesti/rss.php':{name:'RTRS',scope:'regional',host:'rtrs.tv'},
 'https://srpskainfo.com/category-feed/sve-vijesti/':{name:'Srpskainfo',scope:'regional',host:'srpskainfo.com'},
 'https://www.vijesti.ba/rss/svevijesti':{name:'Vijesti.ba',scope:'national',host:'vijesti.ba'},
 'https://www.akta.ba/rss':{name:'Akta',scope:'national',host:'akta.ba'},
 'https://novi.ba/rss.xml':{name:'Novi',scope:'national',host:'novi.ba'},
 'https://www.cbbh.ba/Feed/Rss/':{name:'Centralna banka BiH',scope:'national',host:'cbbh.ba'},
 'https://www.bl-portal.com/feed/':{name:'BL Portal',scope:'city-publisher',host:'bl-portal.com'},
 'https://banjaluka.net/feed/':{name:'Banjaluka.net',scope:'city-publisher',host:'banjaluka.net'}
})
export const reviewedCitySourceIds=Object.freeze([])
const neutralCategories=new Set(['biznis','sport','kultura','turizam','obrazovanje','tehnologija','zdravlje'])
const publisherHost=url=>url.hostname.toLowerCase().replace(/^www\./,'')
const isRecent=(value,now,window=600000)=>Number.isSafeInteger(value)&&value>=now-window&&value<=now+60000
function safeSourceURL(value,host,article=false){
 if(typeof value!=='string'||value.length>1600||/[\u0000-\u0020]/.test(value))return null
 try{
  const url=new URL(value)
  if(url.protocol!=='https:'||url.port||url.username||url.password||publisherHost(url)!==host)return null
  if(url.pathname.includes('@')||/%40|%00/i.test(url.pathname)||url.hash)return null
  if(article&&url.pathname==='/'&&!url.search)return null
  // Only article-number/language query parameters; do not expose credentials, identifiers or tracking data.
  for(const [key,value] of url.searchParams){
   if(!((['id','p','article'].includes(key)&&/^\d{1,18}$/.test(value))||(key==='lang'&&/^(bs|sr|hr|en)$/.test(value))))return null
  }
  return url.href
 }catch{return null}
}
export function localSourceListing(data,now=Date.now(),reviewed=reviewedCitySourceIds){
 const empty=status=>({status,items:[]})
 if(!data||data.country!=='bih'||!Array.isArray(data.items)||!Array.isArray(data.stats))return empty('unavailable')
 if(!isRecent(data.lastRun,now)||!isRecent(data.lastSuccess,now))return empty('stale')
 if(!Number.isSafeInteger(data.sourcesOk)||data.sourcesOk<=0)return empty('unavailable')
 const langFresh=lang=>data.stats.some(x=>x.language===lang&&x.ok===true&&x.skipped!==true&&isRecent(x.lastSuccess,now))
 const cityItems=data.items.filter(x=>x?.country==='bih'&&x.city===slug&&x.image===null)
 if(!cityItems.length)return empty('unavailable-local')
 const ready=new Set(reviewed),out=new Map()
 for(const x of cityItems){
   const source=Object.hasOwn(localSourceCatalog,x.sourceId)?localSourceCatalog[x.sourceId]:null
   if(!source||source.scope!==x.cityScope||!ready.has(x.sourceId)||!neutralCategories.has(x.category)||!['bs','sr'].includes(x.language)||!langFresh(x.language))continue
   const date=Date.parse(x.date)
   if(!Number.isFinite(date)||date>now+60000||date<now-7*86400000)continue
   const href=safeSourceURL(x.link,source.host,true),origin=safeSourceURL(x.sourceUrl,source.host)
   if(!href||!origin||out.has(href))continue
   // Only the verified publisher label, safe link and date; no third-party title/body/image is copied.
   out.set(href,{href,source:source.name,date:new Date(date).toISOString().slice(0,10)})
   if(out.size===12)break
 }
 return out.size?{status:'available',items:[...out.values()]}:empty('review-pending')
}
export async function fetchCitySources(sync){
 if(!sync||typeof sync.fetch!=='function')return null
 try{
   const response=await sync.fetch('https://gnk-asg.hr/aktual/api/sync/news/bih',{headers:{accept:'application/json'},signal:AbortSignal.timeout(3200)})
   if(!response.ok)return null
   const data=await response.json()
   return data?.country==='bih'?data:null
 }catch{return null}
}
function sourceSection(data,now,reviewed){
 const listing=localSourceListing(data,now,reviewed)
 const status={unavailable:'Trenutno nije dostupan potvrđeni ciklus izvora.',stale:'Zadnji ciklus nije svjež. Stare poveznice nisu prikazane.','unavailable-local':'U zadnjem ciklusu nema potvrđenih zapisa s oznakom Banja Luka.','review-pending':'Lokalne poveznice čekaju potvrdu opsega i prava izvora.',available:'Poveznice iz posljednjeg svježeg ciklusa; otvaraju izvorni sadržaj izdavača.'}[listing.status]
 return '<section aria-label="Lokalni izvori"><h2>Lokalni izvori · Banja Luka</h2><p class="city-scope">Poveznice izdavača, odvojene od vlastitih članaka Aktual Media. Bez preslikavanja teksta i fotografija.</p><p class="city-empty" role="status">'+status+'</p>'+(listing.items.length?'<ul>'+listing.items.map(x=>'<li><a href="'+esc(x.href)+'" rel="noopener noreferrer">'+esc(x.source)+' · otvori izvor</a> <time datetime="'+esc(x.date)+'">'+esc(x.date)+'</time></li>').join('')+'</ul>':'')+ '<h3>Službeni izvori · izravne poveznice</h3><ul><li><a href="https://www.banjaluka.rs.ba/" rel="noopener noreferrer">Grad Banja Luka</a></li><li><a href="https://www.cbbh.ba/" rel="noopener noreferrer">Centralna banka BiH</a></li></ul><p class="city-scope">Direktorij provjerenih javnih stranica, ne potvrda aktivnog gradskog RSS uvoza.</p><p><a href="/aktual/izvori-uzivo/?country=bih">Pregled izvora Bosne i Hercegovine</a> <small>(svi izvori BiH, ne samo Banja Luka)</small></p><p><a href="/aktual/api/rss/city/banja-luka">RSS Banja Luka</a> <small>(poveznice dostupne nakon potvrde izvora i svježeg ciklusa)</small></p></section>'
}

export function renderBanjaLuka(rows,pages,headers,now=Date.now(),syncData=null,reviewed=reviewedCitySourceIds){
 const canonical=host+route,title='Banja Luka | Aktual Media',description='Gradsko izdanje Aktual Media Banja Luka, sa zasebno označenim vijestima iz Republike Srpske i Bosne i Hercegovine.'
 const local=selected(rows,localURLs,now),regional=selected(rows,regionalURLs,now)
 const shellCSS='.am-city-page{margin:0;background:#0a0000;color:#f0f0f0;font:16px/1.5 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.am-city-page main,.am-city-page footer{max-width:1240px;margin:auto;padding:16px;box-sizing:border-box}.am-city-page footer a,.am-city-page main a{color:#ff8995}.am-city-page footer nav{display:flex;flex-wrap:wrap;gap:12px}.am-city-page h1{font-size:clamp(32px,6vw,56px);line-height:1.04;margin:16px 0}.am-city-page h2{font-size:clamp(19px,4vw,27px);line-height:1.25;color:#fafafa}.city-scope{color:#c6d9fc;font-size:14px}.city-empty{background:#14151b;border:1px solid #31333c;border-radius:12px;padding:16px}.am-city-page .am-own{margin:12px 0}.am-strip>a:focus-visible{outline:2px solid #ff8995;outline-offset:2px}@media(max-width:650px){.am-city-page main,.am-city-page footer{padding:12px}.am-city-page .am-own{max-width:100%}}'
 const structured=JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:title,url:canonical,inLanguage:'bs',isPartOf:{'@type':'WebSite',name:'Aktual Media',url:host+root},about:{'@type':'City',name:'Banja Luka'}}).replaceAll('<','\\u003c')
 const html='<!doctype html><html lang="bs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+canonical+'"><meta name="robots" content="'+(local.length?'index,follow':'noindex,follow')+'"><meta name="theme-color" content="#000000"><meta name="geo.region" content="BA"><meta name="geo.placename" content="Banja Luka"><meta property="og:type" content="website"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+canonical+'"><meta property="og:site_name" content="Aktual Media"><link rel="icon" href="/aktual/favicon.svg"><link rel="stylesheet" href="/aktual/desk-v3.css"><style>'+cityChromeCSS+cityNavCSS+shellCSS+'</style><script type="application/ld+json">'+structured+'</script></head><body class="am-city-page">'+cityMasthead(slug)+cityNav(pages,route)+'<main><p class="city-scope">GRADSKO IZDANJE · BOSNA I HERCEGOVINA</p><h1>Banja Luka</h1><h2>Vijesti iz Banje Luke</h2>'+(local.length?strip(local):'<p class="city-empty" role="status">Trenutno nema potvrđenih vlastitih gradskih priloga u ovom izdanju. Najnoviji relevantni regionalni sadržaji prikazani su odvojeno.</p>')+'<h2>Republika Srpska i Bosna i Hercegovina</h2><p class="city-scope">Vlastiti regionalni prilozi; podaci se ne odnose posebno na Banju Luku.</p>'+(regional.length?strip(regional):'<p class="city-empty">Nema dostupnih potvrđenih regionalnih priloga. <a href="/aktual/?country=bih">Otvori izdanje BiH.</a></p>')+sourceSection(syncData,now,reviewed)+'</main><footer><nav aria-label="Poveznice izdanja"><a href="/aktual/?country=bih">Aktual BiH</a><a href="/aktual/arhiva/">Arhiva Aktual Media</a><a href="/aktual/">Sva izdanja</a></nav></footer></body></html>'
 return new Response(html,{headers:{...headers,'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}
export const banjaLukaRoute=route

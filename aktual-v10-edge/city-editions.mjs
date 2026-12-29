// City navigation and local edition: use existing /aktual/ paths, never a new portal.
const root='/aktual/', host='https://gnk-asg.hr', slug='banja-luka', route=root+'?city='+slug
const labels={zagreb:'Zagreb',split:'Split',rijeka:'Rijeka',osijek:'Osijek',sarajevo:'Sarajevo',beograd:'Beograd',ljubljana:'Ljubljana',skopje:'Skoplje',pristina:'Priština',podgorica:'Podgorica','banja-luka':'Banja Luka',budapest:'Budimpešta',roma:'Rim',sofia:'Sofija',bucuresti:'Bukurešt',nairobi:'Nairobi',jakarta:'Jakarta','new-york':'New York','sao-paulo':'São Paulo',sydney:'Sydney',singapore:'Singapur',cairo:'Kairo',tokyo:'Tokio',beijing:'Peking'}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const cityNavCSS='.am-city-nav{max-width:1240px;margin:12px auto;padding:10px 16px;box-sizing:border-box;background:#14151b;border:1px solid #31333c;border-radius:12px;color:#fafafa;font:14px/1.45 system-ui}.am-city-nav strong{display:block;color:#ff8995;letter-spacing:.08em;margin-bottom:8px}.am-city-nav>div{display:flex;flex-wrap:wrap;gap:8px}.am-city-nav a{border:1px solid #414958;border-radius:18px;padding:7px 12px;color:#fafafa;text-decoration:none}.am-city-nav a:hover,.am-city-nav a[aria-current="page"]{border-color:#f75165;background:#28191f;color:#ff8995}.am-city-nav a:focus-visible{outline:2px solid #ff8995;outline-offset:2px}@media(max-width:650px){.am-city-nav{margin:12px 16px;padding:10px}.am-city-nav a{font-size:13px}}'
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
export function renderBanjaLuka(rows,pages,headers,now=Date.now()){
 const canonical=host+route,title='Banja Luka | Aktual Media',description='Gradsko izdanje Aktual Media Banja Luka, sa zasebno označenim vijestima iz Republike Srpske i Bosne i Hercegovine.'
 const local=selected(rows,localURLs,now),regional=selected(rows,regionalURLs,now)
 const shellCSS='body{margin:0;background:#0a0000;color:#fafafa;font:16px/1.5 system-ui}main,header,footer{max-width:1240px;margin:auto;padding:16px;box-sizing:border-box}header{border-bottom:4px solid #e10600;display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px}header strong{font-size:clamp(22px,5vw,36px);color:#e10600;letter-spacing:-.04em}header a,footer a,main a{color:#ff8995}header nav,footer nav{display:flex;flex-wrap:wrap;gap:12px}h1{font-size:clamp(32px,6vw,56px);line-height:1.04;margin:16px 0}h2{font-size:clamp(19px,4vw,27px);line-height:1.25;color:#fafafa}.city-scope{color:#c6d9fc;font-size:14px}.am-city-nav{margin:12px 0}.city-empty{background:#14151b;border:1px solid #31333c;border-radius:12px;padding:16px}.am-own{margin:12px 0}.am-strip>a:focus-visible{outline:2px solid #ff8995;outline-offset:2px}@media(max-width:650px){header,main,footer{padding:12px}.am-city-nav{margin:12px 0}.am-own{max-width:100%}}'
 const structured=JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:title,url:canonical,inLanguage:'bs',isPartOf:{'@type':'WebSite',name:'Aktual Media',url:host+root},about:{'@type':'City',name:'Banja Luka'}}).replaceAll('<','\\u003c')
 const html='<!doctype html><html lang="bs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+canonical+'"><meta name="robots" content="'+(local.length?'index,follow':'noindex,follow')+'"><meta name="theme-color" content="#000000"><meta name="geo.region" content="BA"><meta name="geo.placename" content="Banja Luka"><meta property="og:type" content="website"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+canonical+'"><meta property="og:site_name" content="Aktual Media"><link rel="icon" href="/aktual/favicon.svg"><link rel="stylesheet" href="/aktual/desk-v3.css"><style>'+cityNavCSS+shellCSS+'</style><script type="application/ld+json">'+structured+'</script></head><body><header><a href="/aktual/" style="text-decoration:none"><strong>AKTUAL MEDIA</strong></a><nav aria-label="Glavna navigacija"><a href="/aktual/">Naslovnica</a><a href="/aktual/?country=bih">Bosna i Hercegovina</a><a href="/aktual/izdanja/">Sva izdanja</a><a href="/aktual/radioaktual">Slušaj Aktual Radio</a></nav></header><main><p class="city-scope">GRADSKO IZDANJE · BOSNA I HERCEGOVINA</p><h1>Banja Luka</h1>'+cityNav(pages,route)+'<h2>Vijesti iz Banje Luke</h2>'+(local.length?strip(local):'<p class="city-empty" role="status">Trenutno nema potvrđenih vlastitih gradskih priloga u ovom izdanju. Najnoviji relevantni regionalni sadržaji prikazani su odvojeno.</p>')+'<h2>Republika Srpska i Bosna i Hercegovina</h2><p class="city-scope">Vlastiti regionalni prilozi; podaci se ne odnose posebno na Banju Luku.</p>'+(regional.length?strip(regional):'<p class="city-empty">Nema dostupnih potvrđenih regionalnih priloga. <a href="/aktual/?country=bih">Otvori izdanje BiH.</a></p>')+'</main><footer><nav aria-label="Poveznice izdanja"><a href="/aktual/?country=bih">Aktual BiH</a><a href="/aktual/arhiva/">Arhiva Aktual Media</a><a href="/aktual/izdanja/">Sva izdanja</a></nav></footer></body></html>'
 return new Response(html,{headers:{...headers,'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}
export const banjaLukaRoute=route

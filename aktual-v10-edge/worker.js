import {editionFeed,patchEditionPage,patchRssClient,rssChunk,oldRssChunk} from './edition-rss.mjs'
import {manifestPath,radioManifest,ui as radioInstallUi} from './radio-app.mjs'
import {oldPhotos,selectDesk,rail,mix,answer,forecast,cityInfo,english,enPage} from './world.js'
import capitals from './capitals.json'
import {authorize,sections} from './press.js'
export {Press} from './press.js'
import {article,photoPage,block,expand} from './display.js'
import archiveStories from './editorial.json'
import indexNow from './indexnow.json'
import {cards,render,syndicate} from './opinion.js'
import pages from './pages.json'
import geo from './geo.json'
import editionsLive from './assets/izdanja.json'
import {editionPromo} from './edition-promo.js'
import {ownedFreshResponse} from './owned-fresh.mjs'
import {recentOwnLinks} from './recent-own-links.mjs'
import {cityResponse,cityRoute} from './city-owned.mjs'
const liveRoute='/aktual/izvori-uzivo/'
const liveEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
async function countryLive(u,env){
  const asked=u.searchParams.get('country')||'hrvatska'
  const known=Object.hasOwn(editionsLive,asked), slug=known?asked:'hrvatska'
  const edition=editionsLive[slug],now=Date.now(),cut=now-600000
  let d
  if(known)try{
    const reply=await env.SYNC.fetch('https://gnk-asg.hr/aktual/api/sync/news/'+encodeURIComponent(slug),{signal:AbortSignal.timeout(3200)})
    if(reply.ok)d=await reply.json()
  }catch{}
  const match=s=>s===edition.lang||(edition.lang==='sr'&&s==='srp')
  const good=d?.country===slug&&Number.isSafeInteger(d.lastRun)&&d.lastRun>=cut&&d.lastRun<=now+60000&&Array.isArray(d.stats)
    ?d.stats.filter(x=>match(x.language)&&x.ok===true&&x.lastSuccess>=cut&&x.lastSuccess<=now+60000).length:0
  const listing=[]
  if(good&&Array.isArray(d.items))for(const x of d.items){
    if(listing.length>=30)break
    if(x.country!==slug||!match(x.language)||typeof x.link!=='string'||typeof x.title!=='string'||typeof x.sourceName!=='string'||!x.title.trim()||!x.sourceName.trim())continue
    try{
      const url=new URL(x.link)
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>1600)continue
      listing.push('<li><a href="'+liveEscape(url.href)+'" rel="noopener noreferrer">'+liveEscape(x.title.slice(0,320))+'</a> <small>· '+liveEscape(x.sourceName.slice(0,140))+'</small></li>')
    }catch{}
  }
  const opts=Object.entries(editionsLive).map(([k,v])=>'<option value="'+liveEscape(k)+'"'+(k===slug?' selected':'')+'>'+liveEscape(v.name)+'</option>').join('')
  const status=!known?'Nepoznato izdanje.':listing.length?'Prikazane su poveznice iz zadnjeg raspoloživog ciklusa.':'Svježe lokalne poveznice trenutačno nisu dostupne. Stari unosi nisu prikazani.'
  return new Response('<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><title>Izvori uživo po državama | GNK Aktual</title><style>body{background:#131722;color:#fff;font:1rem/1.5 system-ui;max-width:60rem;margin:auto;padding:1rem}a{color:#f4c778}select,button{padding:.5rem}li{margin:.75rem 0}small{color:#ddd}</style></head><body><nav><a href="/aktual/">Aktual</a> · <a href="/gnk-aktual/novosti/rss-izvori/">GNK RSS imenik</a> · <a href="https://aktual-media.pages.dev/aktual/izvori/">Aktual Media izvori</a></nav><h1>Izvori uživo po državama</h1><p>Naslovi i izravne poveznice na izdavače, bez preslika članaka i fotografija. Google News agregati označeni su nazivom izvora.</p><form method="get" action="/aktual/izvori-uzivo/"><label for="country">Izdanje države</label> <select id="country" name="country">'+opts+'</select> <button type="submit">Prikaži</button></form><h2>'+liveEscape(edition.name)+'</h2><p role="status">'+status+'</p>'+(listing.length?'<ul>'+listing.join('')+'</ul>':'')+'</body></html>',{status:known?200:404,headers:{...headers,'content-type':'text/html;charset=utf-8','x-robots-tag':'noindex, follow','cache-control':'no-store'}})
}
const root='/aktual/', origin='https://aktual-media-gnk-asg-nlcc.zai-ai.site'
const source='d055b2b7fe15b4e390c185122217e8814073edc0'
const headers={'x-aktual-source':source,'x-content-type-options':'nosniff'}
const json=(data,status=200)=>Response.json(data,{status,headers:{...headers,'cache-control':'no-store'}})
function rewritten(response,text){
  const h=new Headers(response.headers)
  for(const k of ['content-length','content-encoding','etag','last-modified'])h.delete(k)
  return new Response(text,{status:response.status,headers:h})
}
async function sampledSyncHealth(env){
  const country='hrvatska', windowMs=10*60*1000;
  const empty=()=>json({status:'unknown',scope:'single-edition-sample',country,reason:'sample-unavailable',networkStatus:'unverified'});
  const ctl=new AbortController();let deadline;
  try{
    const read=async()=>{
      const r=await env.SYNC.fetch('https://gnk-asg.hr/aktual/api/sync/status/'+country,{headers:{accept:'application/json'},signal:ctl.signal});
      return r.ok?await r.json():null;
    };
    const timeout=new Promise((_,reject)=>{deadline=setTimeout(()=>{ctl.abort();reject(Error('sample-timeout'))},2500)});
    const d=await Promise.race([read(),timeout]), now=Date.now();
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    const time=x=>Number.isSafeInteger(x)&&x>0&&x<=now+60000;
    if(d?.country!==country||!count(d.sourcesOk)||!count(d.sourcesConfigured)||d.sourcesOk>d.sourcesConfigured||!time(d.lastRun)||!(d.lastSuccess===null||time(d.lastSuccess)&&d.lastSuccess<=d.lastRun))return empty();
    const fresh=d.sourcesOk>0&&d.lastSuccess!==null&&now-d.lastSuccess<=windowMs&&now-d.lastRun<=windowMs;
    return json({status:fresh?'ok':'degraded',scope:'single-edition-sample',country,networkStatus:'unverified',sourcesOk:d.sourcesOk,sourcesConfigured:d.sourcesConfigured,fresh,lastSuccess:d.lastSuccess===null?null:new Date(d.lastSuccess).toISOString()});
  }catch{return empty()}finally{clearTimeout(deadline)}
}
async function serve(request,env){
  const u=new URL(request.url),path=u.pathname
  if(u.hostname!=='gnk-asg.hr'||!(path=== '/aktual'||path.startsWith(root)))return new Response(null,{status:404})
  if(['GET','HEAD'].includes(request.method)&&path==='/aktual/izvori-uzivo')return Response.redirect(new URL(liveRoute+u.search,u),308)
  if(['GET','HEAD'].includes(request.method)&&path===liveRoute)return countryLive(u,env)
  const press=()=>env.PRESS.getByName('desk')
  if(path==='/aktual/api/ai-agent'&&request.method==='POST')return answer(request,press())
  if(path==='/aktual/api/objavi'&&request.method==='POST'){
    try{
      const auth=await authorize(request)
      if(!auth)return json({error:'Uređaj nije ovlašten.'},403)
      return json(await press().submit(auth))
    }catch(err){return json({error:/^(Duplikat|Potvrdite|Provjerite|Neispravn|Potrebna|WebP)/.test(err.message)?err.message:'Provjerite ovlasti, sadržaj i format slike.'},400)}
  }
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
  if(path==='/aktual'){u.pathname=root;return Response.redirect(u.href,308)}
  const p=path.slice(root.length), q=u.searchParams
  if((p===''&&q.get('city')==='banja-luka')||p==='api/rss/city/banja-luka'){const rss=p!=='',choice=cityRoute(u,rss);if(!choice)return new Response(null,{status:400});if(choice.redirect)return Response.redirect(new URL(choice.redirect,u),308);let rows;try{rows=await press().list()}catch{rows=null}return cityResponse(rows,{rss,locale:choice.locale})}
  if(p==='desk-v3.css'||p==='desk-v3.js')return asset('/'+p,p.endsWith('css')?'text/css':'application/javascript')
  if(p==='api/vrijeme')return Object.hasOwn(capitals,q.get('country'))?forecast(q.get('country')):json({error:'Unknown edition'},404)
  if(/^(vijesti|komentari|analize|intervjui|kolumne|priopcenja)\/[a-z0-9-]+-[a-f0-9]{12}\/en\/$/.test(p)){
    const row=await press().read(path.slice(0,-3))
    if(row&&english(JSON.parse(row)))return enPage(JSON.parse(row),await press().list())
    return new Response(null,{status:404})
  }
  if(p==='limited-edition-quiz/') {
    const form=await asset('/limited-edition-quiz.html','text/html;charset=utf-8','no-store')
    const h=new Headers(form.headers)
    h.set('x-robots-tag','noindex, nofollow')
    h.set('referrer-policy','no-referrer')
    h.set('content-security-policy',"default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    return new Response(form.body,{status:form.status,headers:h})
  }
  if(p==='izdanja.json')return asset('/izdanja.json','application/json')
  if(p.startsWith('komentari/')&&p.endsWith('/slika-1/')){
    const prior=oldPhotos.find(a=>a.url===path.slice(0,-8))
    if(prior)return photoPage(prior,0)
  }
  const slide=p.match(/^(vijesti|komentari|analize|intervjui|kolumne|priopcenja)\/[a-z0-9-]+-[a-f0-9]{12}\/slika-([1-6])\/$/)
  if(slide){
    const row=await press().read(path.slice(0,-8))
    return row?photoPage(JSON.parse(row),Number(slide[2])-1):new Response(null,{status:404})
  }
  const im=p.match(/^slike\/([a-f0-9]{64})-([0-5])\.webp$/)
  if(im){
    const chunks=await press().image(im[1],Number(im[2]))
    return chunks.length?new Response(new Blob(chunks),{headers:{'content-type':'image/webp','cache-control':'public,max-age=60'}}):new Response(null,{status:404})
  }
  if(/^(vijesti|komentari|analize|intervjui|kolumne|priopcenja)\/[a-z0-9-]+-[a-f0-9]{12}\/$/.test(p)&&!archiveStories.some(a=>a.url===path)){
    const row=await press().read(path)
    return row?article(JSON.parse(row),await press().list()):new Response(null,{status:404})
  }
  if(p==='objavi/') {
    const form=await asset('/objavi.html','text/html;charset=utf-8','no-store')
    const h=new Headers(form.headers)
    h.set('x-robots-tag','noindex, nofollow')
    h.set('content-security-policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    return new Response(form.body,{status:form.status,headers:h})
  }
  if(/^objave-slike\/[a-z0-9-]+\.webp$/.test(p))return asset('/'+p,'image/webp')
  // Open the external SOC as a top-level document, never a blocked iframe.
  if(!p&&q.has('napadi')&&!['automatizacija','api-docs','admin'].some(k=>q.has(k)))return new Response(null,{status:302,headers:{location:'https://aktualmedia.netlify.app/','cache-control':'no-store'}})
  // Two identified historical pages plus their original, exact image names.
  if(p==='adria-bank-project-update'||p==='gnk-asg-504-milijuna-eura-prihoda'){
    u.pathname=path+'/'
    return Response.redirect(u.href,308)
  }
  const archiveImage=p.match(/^gnk-asg-504-milijuna-eura-prihoda\/img\/(hero|pocetna-infografika|ilustracija-1-hero|ilustracija-2-bilanca|ilustracija-3-novcanik|ilustracija-4-nadzor|ilustracija-5-izvoz|ilustracija-6-save-publish|ilustracija-7-pozitivni|ilustracija-8-model)\.webp$/)
  if(archiveImage)return asset('/archive-504-images/'+archiveImage[1]+'.webp','image/webp')
  if(p===indexNow.key+'.txt')return new Response(indexNow.key,{headers:{...headers,'content-type':'text/plain;charset=utf-8'}})
  if(p==='nerin-sefic'||p==='nerin-sefic/'){
    u.pathname=root+'nermin-sefic'
    return Response.redirect(u.href,308)
  }
  // Normalize only aliases of known static pages; leave API, assets, and
  // commentary canonicals alone. Keep query strings for inbound links.
  if(p&&path.endsWith('/')&&Object.hasOwn(pages,path.slice(0,-1))){
    u.pathname=path.slice(0,-1)
    return Response.redirect(u.href,308)
  }
  async function asset(key,type,cache='public,max-age=60'){
    const url=new URL(request.url);url.pathname=key;url.search=''
    const a=await env.ASSETS.fetch(new Request(url.href))
    if(a.status!==200)return new Response(null,{status:a.status})
    const h=new Headers(a.headers)
    for(const [k,v] of Object.entries(headers))h.set(k,v)
    h.set('cache-control',cache)
    if(type)h.set('content-type',type)
    return new Response(a.body,{headers:h})
  }
  if(['arhiva','nermin-sefic-fotografije'].includes(p)){
    u.pathname+='/'
    return Response.redirect(u.href,308)
  }
  if(p==='nermin-sefic-fotografije/')return asset('/nermin-sefic-fotografije.html','text/html;charset=utf-8')
  if(p==='arhiva/'){
    const page=await asset('/arhiva.html','text/html;charset=utf-8')
    const escape=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
    const links=[...await press().list(),...archiveStories].sort((a,b)=>b.date.localeCompare(a.date)).map(a=>'<li><a href="'+escape(a.url)+'">'+escape(a.title)+'</a></li>').join('')
    return new Response((await page.text()).replace('<!--NEW-->',()=>'<details open><summary>Urednički tekstovi · '+archiveStories.length+'</summary><ul>'+links+'</ul></details>'),{headers:{...headers,'content-type':'text/html;charset=utf-8'}})
  }
  if(p==='api/health')return sampledSyncHealth(env)
  if(p==='api/geoip'){
    const code=(q.get('cc')||request.cf?.country||'').toUpperCase()
    const c=Object.hasOwn(geo,code)?geo[code]:null
    return json({...c||geo.HR,detected:!!c,fallback:!c})
  }
  if(p==='api/stats'||p==='api/network-agents')return asset('/'+p.replace('/','-'),'application/json')
  const slug=q.get('country')||'hrvatska'
  if(/^editorial-media\/[a-f0-9]{64}\.webp$/.test(p))return asset('/'+p,'image/webp','public,max-age=31536000,immutable')
  if(p==='api/komentari')return json(cards(slug))
  if(p.startsWith('komentari/'))return render(path,headers)
  const rssEdition=p.match(/^api\/rss\/([^/]{1,180})$/)
  if(rssEdition&&rssEdition[1]!=='central'){
    let country
    try{country=decodeURIComponent(rssEdition[1])}catch{return new Response(null,{status:404})}
    const mode=q.get('lang')||'local'
    if(!['local','en'].includes(mode)||!Object.hasOwn(editionsLive,country))return new Response(null,{status:404})
    const xml=editionFeed(country,mode,await press().list(),editionsLive)
    return new Response(xml,{headers:{...headers,'content-type':'application/rss+xml; charset=utf-8','cache-control':'public,max-age=120'}})
  }
  if(['sitemap.xml','news-sitemap.xml','api/rss/central','image-sitemap.xml'].includes(p))return expand(p==='image-sitemap.xml'?await asset('/'+p,'application/xml; charset=utf-8'):await syndicate(asset,p,headers),p,await press().list())
  const category=Object.values(sections).includes(p)
  if(['drustvo','ostalo'].includes(p)){
    const rows=(await press().list()).filter(a=>a.route===p)
    return new Response('<!doctype html><html lang="hr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+(p==='drustvo'?'Društvo':'Ostalo')+' | Aktual Media</title><link rel="canonical" href="https://gnk-asg.hr/aktual/'+p+'"><body style="background:#131722;color:white"><a style="color:white" href="/aktual/">Aktual Media</a><h1>'+(p==='drustvo'?'Društvo':'Ostalo')+'</h1>'+(rows.length?'':'<p>Trenutačno nema priloga u rubrici. Najnovije iz drugih rubrika</p>')+block(rows.length?rows:(await press().list()).filter(a=>a.country==='hrvatska').slice(0,6)),{headers:{'content-type':'text/html;charset=utf-8'}})
  }
  if(p==='api/breaking'){
    const referer=new URL(request.headers.get('referer')||u.href,u.href)
    const country=q.get('country')||referer.searchParams.get('country')||'hrvatska'
    const items=selectDesk(await press().list(),country,referer.searchParams.get('lang')==='en').filter(a=>a.urgent&&Date.now()-Date.parse(a.date)<7200000)
    return json({country,items:items.slice(0,10)})
  }
  // Opt-in canonical own newsroom route; no dependency on stale external feed sync.
  if((p==='api/news'&&q.get('mode')==='owned-fresh')||p==='api/rss/edition'){
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
    let rows;try{rows=await press().list()}catch{return Response.json({status:'owned-store-unavailable',items:[],liveBroadcast:false},{status:503,headers:{'cache-control':'no-store','access-control-allow-origin':'*'}})}
    return ownedFreshResponse(rows,editionsLive,q,{rss:p==='api/rss/edition'});
  }
  if(['api/news','api/rotate'].includes(p)&&Object.hasOwn(pages,root+'?country='+slug)){
    const limit=Math.min(300,Math.max(1,Number(q.get('limit'))||300))
    const mode=q.get('lang')==='en'?'en':'local'
    const tick=Math.floor(Date.now()/900000)
    let desk=p==='api/news'?selectDesk(await press().list(),slug,mode==='en',q.has('country')):[]
    if(slug==='crna-gora'&&mode==='local'&&q.has('country')){
      // Montenegro's local feed is Serbian. Keep English originals in the English edition, not here.
      desk=desk.filter(item=>item.language==='sr'||item.language==='srp')
      if(desk.some(item=>item.language==='srp'))desk=desk.map(item=>item.language==='srp'?{...item,language:'sr'}:item)
    }
    const version=desk.length?tick+'-'+desk.length+'-'+desk[0].link.split('-').at(-1).split('/')[0]+'-':''
    const prefix='"'+encodeURIComponent(slug)+'-'+mode+'-'+limit+'-'+version
    const prior=request.headers.get('if-none-match')||''
    const tag=prior.startsWith(prefix)&&/^[a-z0-9-]+$/.test(slug)?'"'+slug+'-'+prior.slice(prefix.length):''
    const r=await env.SYNC.fetch('https://gnk-asg.hr/aktual/api/sync/news/'+encodeURIComponent(slug),{headers:{'if-none-match':tag}}).catch(()=>new Response(null,{status:503}))
    if(r.status===304)return new Response(null,{status:304,headers:{...headers,etag:prior}})
    if(!r.ok)return desk.length?json({country:slug,items:desk.slice(0,limit),sourcesConfigured:0,sourcesOk:0,stale:true,lastSuccess:null,syncUnavailable:true}):json({error:'Sync unavailable'},503)
    const d=await r.json(),lang=mode==='en'?'en':d.localLanguage
    if(prior===prefix+d.lastRun+'"')return new Response(null,{status:304,headers:{...headers,etag:prior}})
    const matches=x=>x.language===lang||(lang==='sr'&&x.language==='srp')
    const stats=d.stats.filter(matches)
    const items=mix(d.items.filter(matches).slice(0,limit).map(x=>({...x,language:lang})),desk,limit,tick)
    const sourcesOk=stats.filter(x=>x.ok&&!x.skipped).length
    const lastSuccess=Math.max(0,...stats.map(x=>x.lastSuccess||0))||null
    return Response.json({country:slug,lang,items,lastRun:d.lastRun,lastSuccess,sourcesConfigured:stats.length,sourcesOk,cached:true,stale:!sourcesOk||Date.now()-lastSuccess>600000},{headers:{...headers,etag:prefix+d.lastRun+'"','cache-control':'private,no-cache'}})
  }
  if(['api/news','api/breaking','api/rotate'].includes(p)){
    const target=new URL('/'+p,origin)
    for(const k of ['country','limit','mode']){
      const v=q.get(k)
      if(v&&/^[a-z0-9-]{1,60}$/i.test(v))target.searchParams.set(k,v)
    }
    if(!target.searchParams.has('country'))target.searchParams.set('country','hrvatska')
    try{
      const r=await fetch(target,{redirect:'manual',headers:{accept:'application/json'},signal:AbortSignal.timeout(18000),cf:{cacheTtl:45,cacheEverything:true}})
      if(r.ok&&r.headers.get('content-type')?.includes('application/json'))return json(await r.json())
    }catch{}
    return json({error:'Feed unavailable'},502)
  }
  if(p==='sw.js')return asset('/sw.js','application/javascript','no-cache')
  if(p==='manifest.webmanifest')return asset('/'+p,'application/manifest+json')
  if(path===manifestPath)return new Response(JSON.stringify(radioManifest),{headers:{...headers,'content-type':'application/manifest+json; charset=utf-8','cache-control':'max-age=300'}})

  if(['sitemap.xml','news-sitemap.xml','image-sitemap.xml'].includes(p))return asset('/'+p,'application/xml; charset=utf-8')
  if(p==='_next/static/chunks/'+rssChunk){
    const upstream=await asset('/_next/static/chunks/'+oldRssChunk,'application/javascript','public,max-age=31536000,immutable')
    if(!upstream.ok)return upstream
    const original=await upstream.text(),patched=patchRssClient(original)
    const result=rewritten(upstream,patched??original)
    // Fail closed on the rewrite, not on the entire portal hydration. Source
    // drift is observable and never cached under this versioned route.
    if(patched===null){result.headers.set('cache-control','no-store');result.headers.set('x-aktual-rss-client','unmodified-fallback')}
    return result
  }
  if(p.startsWith('_next/static/'))return asset('/'+p,null,'public,max-age=31536000,immutable')
  if(p==='robots.txt'||/^(deploy\/[^/]+\.png|nermin-photos\/.+\.(webp|jpg|svg|png)|[\w-]+\.svg)$/.test(p))return asset('/'+p)
  let key=path
  if(!p){
    for(const k of ['automatizacija','api-docs','admin'])if(q.has(k))return new Response(null,{status:403})
    for(const k of ['napadi','country','city','tema','autor','stats','mapa','gnk-asg','foto-galerija']){
      if(q.has(k)){key=root+'?'+k+'='+(q.get(k)||'1');break}
    }
  }
  if(Object.hasOwn(pages,key)){
    let response=await asset(pages[key],'text/html; charset=utf-8')
    if(response.status!==200)return response
    const edition=key.startsWith(root+'?country=')
    // Locale correction only for known local editions with matching metadata.
    // Root navigation uses the new chunk, but retains its central feed.
    if(!p)response=rewritten(response,patchEditionPage(await response.text(),edition?slug:null,q.get('lang')||'local',editionsLive))
    const show=edition||key===root||category||p==='gnk-aktual'||p==='radioaktual'
    const country=edition?slug:({'kanal/beograd':'srbija','kanal/sarajevo':'bih','kanal/budapest':'madjarska','kanal/ljubljana':'slovenija','kanal/roma':'italija','kanal/bucuresti':'rumunjska','kanal/sofia':'bugarska','kanal/new-york':'sad','kanal/paris':'francuska','kanal/sao-paulo':'brazil','kanal/sydney':'australija','kanal/beijing':'kina','kanal/tokyo':'japan','kanal/jakarta':'indonezija','kanal/nairobi':'kenija'})[p]||'hrvatska'
    const local=Object.hasOwn(capitals,country)?country:'hrvatska'
    const enabled=show||p.startsWith('article/')||['svijet','turizam','lifestyle','trending','gnk-asg','gnk-dinamo','nermin-sefic'].includes(p)||p.startsWith('kanal/')
    const technologyTopic=!p&&key===root+'?tema=tehnologija'&&q.get('tema')==='tehnologija'&&[...q].length===1
    const rows=enabled||technologyTopic?await press().list():[]
    const desk=enabled?selectDesk(rows,local,q.get('lang')==='en',edition):[]
    const promotionalNotice=(key===root||edition&&Object.hasOwn(editionsLive,slug))?editionPromo(false,rows):''
    if(category)desk.sort((a,b)=>Number(b.topics.includes(p))-Number(a.topics.includes(p)))
    const {city,tz}=cityInfo(local)
    return new HTMLRewriter().on('head',{element(el){
      if(enabled)el.append('<link rel="stylesheet" href="/aktual/desk-v3.css"><script defer src="/aktual/desk-v3.js" data-country="'+local+'" data-zone="'+tz+'" data-city="'+city.replaceAll('"','&quot;')+'"></script>',{html:true})
    }}).on('body',{element(el){
      if(promotionalNotice)el.append(promotionalNotice,{html:true})
      if(!p&&key===root&&!u.search){const recent=recentOwnLinks(rows);if(recent)el.append(recent,{html:true})}
      if(technologyTopic){const tech=recentOwnLinks(rows.filter(a=>a.route==='tehnologija'&&a.section==='Tehnologija'));if(tech)el.append(tech.replace('Najnovije iz svih izdanja','Najnovije uredničke objave · Tehnologija'),{html:true})}
      if((!p&&[...q].length===0)||(key===root+'?country=bih'&&q.getAll('country').length===1&&[...q].every(([k])=>k==='country'||k==='lang')&&q.getAll('lang').length<=1))el.append('<nav aria-label="Lokalne vijesti" style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:center;padding:.5rem 1rem"><a style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;padding:.35rem .7rem;max-width:100%;overflow-wrap:anywhere;border:1px solid #718095;border-radius:.35rem" href="/aktual/?city=banja-luka">Banja Luka</a><a style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;padding:.35rem .7rem;max-width:100%;overflow-wrap:anywhere;border:1px solid #718095;border-radius:.35rem" lang="en" href="/aktual/?city=banja-luka&amp;lang=en">Banja Luka (English)</a><a style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;padding:.35rem .7rem;max-width:100%;overflow-wrap:anywhere;border:1px solid #718095;border-radius:.35rem" href="/aktual/api/rss/city/banja-luka">RSS Banja Luka</a></nav>',{html:true})
      if(enabled)el.append(rail(desk),{html:true})
      if(!p)el.append('<nav aria-label="RSS po zemljama" style="text-align:center;padding:12px"><a href="/gnk-aktual/novosti/rss-izvori/">RSS vijesti po zemljama</a>　·　<a href="https://aktual-media.pages.dev/aktual/izvori/">Aktual Media · izvori po državama</a>　·　<a href="/aktual/izvori-uzivo/">Izvori uživo</a></nav>',{html:true})
      if(!p||['gnk-asg','nermin-sefic','gnk-dinamo','radioaktual'].includes(p))el.append('<nav aria-label="Arhiva i fotografije" style="background:#101217;color:#ff9ba4;padding:24px 12px 94px;text-align:center;font:600 16px system-ui"><a href="/aktual/arhiva/">Arhiva Aktual Media</a>　·　<a href="/aktual/nermin-sefic-fotografije/">Nermin Sefić u slikama</a></nav>',{html:true})
    }}).on('a[href]',{element(el){
      const href=el.getAttribute('href')
      try{
        const link=new URL(href,u)
        if((link.origin===u.origin&&link.pathname.replace(/\/$/,'')==='/aktual'&&link.searchParams.has('napadi')&&!['automatizacija','api-docs','admin'].some(k=>link.searchParams.has(k)))||(link.href==='https://aktualmedia.netlify.app/'&&/sentinel|shield|\bsoc\b|napadi/i.test((el.getAttribute('aria-label')||'')+' '+(el.getAttribute('title')||'')))){
          el.setAttribute('href','https://aktualmedia.netlify.app/')
          el.setAttribute('target','_blank')
          el.setAttribute('rel','noopener noreferrer')
        }
      }catch{}
    }}).transform(response)
  }
  return new Response(null,{status:404})
}
export default {async fetch(req,env){const response=await serve(req,env);return req.method==='HEAD'?new Response(null,response):response}}


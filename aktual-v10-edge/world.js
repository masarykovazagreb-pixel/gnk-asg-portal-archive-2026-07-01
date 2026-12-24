import covers from './covers.json'
import capitals from './capitals.json'
import editions from './assets/izdanja.json'
import archive from './editorial.json'
import {escape as esc,host} from './press.js'
import {branding} from './branding.js'
export const regional=new Set(['hrvatska','bih','srbija','crna-gora','slovenija','makedonija','kosovo'])
const editionsEN={
 '79ef906a321d':['Saho scores twice as Rudeš come from behind to win in Koprivnica','Sport','Slaven Belupo took the lead in the 12th minute through Ilija Nestorovski. A video review confirmed the goal, but an injury forced the scorer off before half-time.','Cherno Saho scored both goals in a 2–1 away win for Rudeš in round 17 of the Croatian league. Both sides had missed their previous fixtures because of frozen pitches.'],
 '8fa36ad6beab':['Croatian child benefit covers 1,602 more children in November','Finance','Payments for November start on 16 December. The figures reported by Zagorje.com put the number of recipients at 126,014, covering 257,439 children. In October, 125,310 recipients received benefits for 255,837 children.','That works out to an increase of 704 recipients, or about 0.56%. The change is a net figure. Counting first-time claims would also require data on households leaving the scheme.'],
 '61b060df1d7f':['Yacht recovered off Čiovo nearly four months after fire','Society','The yacht Gogo sank in about 31 metres of water after a fire on 24 August. All six people on board were evacuated without injury.','Crews cleared debris on 5 December and moved the wreck to a sheltered bay to wait for better weather. Lifting the damaged hull required two cranes and more than 20 straps. A diver monitored the hull as crews moved it.'],
 '3bcec45315b9':['Seventeen women build a paper nativity scene in Solin','Culture','A group of 17 women used papier-mâché to create two relief panels for the Teatrin space in Solin City Library. Artists Karin Grenc and Tea Morić Šitum led the workshops, which began in October.','The group had worked with plastic for two years. This time the makers built the scene up in layers of paper, using the surface of two panels to tell the story.'],
 '2c55206c17d3':['Why Croatia’s 8.3% price rise does not tell us where drinks cost most','Economy','Eurostat figures reported by 24sata show that alcoholic drink prices rose by 8.3% in Croatia in 2025, compared with 8.1% in Lithuania. The gap was 0.2 percentage points.','If the same basket had cost €100 in each country in 2024, it would have risen to €108.30 and €108.10 respectively. Actual starting prices can differ. Comparing affordability also requires income data.'],
 '400e614b4ebf':['Dubrovnik Advent Run winner averaged 3:37 per kilometre','Sport','About 200 runners registered for a three-kilometre circuit from Lapad stadium. Božo Čanić finished in 10:51, followed by Jakov Perišić in 11:21.','Dividing 651 seconds by three gives a pace of 217 seconds per kilometre. The gap averaged ten seconds per kilometre, but only split times could show where the race was decided.'],
 '184e3ed78a3e':['What Volkswagen’s Dresden chip plans mean for local jobs','Technology','Volkswagen plans to work with international partners on chips for software-defined vehicles in Dresden, according to Poslovni dnevnik. Chip design and semiconductor fabrication can take place in different cities.','A useful test of the local impact will be how many engineers work in the centre, when a prototype is ready and which vehicle will be used to test it. A design centre alone does not establish where the chips will be made.'],
 '3115417964c6':['What a baking workshop in Gardinovec can teach beyond a recipe','Culture','The Gardruža association showed fourth-grade pupils how to prepare dough at the local heritage house. The children then shaped a traditional dish called kuržjača as part of a lesson about St Lucy’s Day.','A recipe can specify a weight of flour more easily than the feel of dough. Asking the pupils to teach a younger class would reveal which parts of the process are best demonstrated by hand.'],
 '9c0d9217246b':['A children’s cycling event offers Čakovec a test of its streets','Society','Families travelled through Trg Republike and Perivoj Zrinski in Čakovec on bicycles, balance bikes, tricycles and scooters. The event brought together people moving at very different speeds.','A useful follow-up would be to ask parents where they have to lift a bike or move onto the road on ordinary days. Their answers could identify kerbs, narrow paths and crossings worth improving.'],
 '10f518e0a421':['What would show whether diamond sensors improve brain imaging?','Science','Lucid Matter is exploring magnetic sensing for research into brain activity. According to Mreža, the project has access to funding of up to $1.5 million through the US National Science Foundation’s X-Labs programme for planning and team building.','The funding ceiling tells us little about sensitivity. A comparison on the same sample, with equal noise levels and repeated measurements, would help show how reliably the device can distinguish a weak signal.']
}
const kinds={Komentar:'Comment',Kolumna:'Column',Vijest:'News',Analiza:'Analysis',Intervju:'Interview',Priopćenje:'Press release'}
const slug=a=>a.url.slice(-13,-1)
export const english=a=>a.englishBrief||editionsEN[slug(a)]
export function enPage(a){
 const [title,section,...body]=english(a),url=host+a.url+'en/',photo=host+a.images[0].path
 const schema={'@context':'https://schema.org','@type':'Article',headline:title,datePublished:a.date,inLanguage:'en',mainEntityOfPage:url,image:photo,citation:a.sources,author:{'@type':'Organization',name:'Aktual Media'},publisher:{'@type':'Organization',name:'Aktual Media'}}
 const meta=branding({...a,body:body.join(' '),title,subtitle:'',section,lang:'en',keywords:section})
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Aktual Media</title><link rel="canonical" href="${url}"><link rel="alternate" hreflang="hr" href="${host+a.url}"><link rel="alternate" hreflang="en" href="${url}"><meta name="robots" content="index,follow,max-image-preview:large"><meta name="description" content="${esc(body[0].slice(0,160))}"><meta name="keywords" content="${esc(meta.keywords.join(', '))}"><meta property="og:title" content="${esc(title)}"><meta property="og:image" content="${photo}"><meta property="og:description" content="${esc(body[0])}"><meta property="og:type" content="article"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${photo}"><script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
 <style>body{background:#10141c;color:#faf8f1;font:17px/1.6 system-ui;max-width:740px;padding:4vw;margin:auto;border-top:6px solid #ff4556;overflow-wrap:anywhere}a,b{color:#ffa5a9}img{margin-top:24px;width:100%;border-radius:12px}p{font:21px/1.55 Georgia,serif}h1{font-size:clamp(30px,5vw,50px);line-height:1.05}</style><nav><a href="/aktual/?lang=en">AKTUAL MEDIA</a> · ${section} · <a href="${a.url}">Hrvatski</a></nav><h1>${esc(title)}</h1><b>${kinds[a.type]} · English brief</b> · ${a.date.slice(0,10)}<br><small>AI-generated from the Croatian article, without human editorial review.</small><a href="${a.url}slika-1/"><img src="${photo}" alt="${esc(title)}"></a>${body.map(t=>'<p>'+esc(t)+'</p>').join('')}Sources · ${a.sources.map(s=>'<a href="'+esc(s)+'">'+esc(new URL(s).hostname)+'</a>').join(' · ')}<hr><small>${esc(meta.tags.join(' '))}</small></html>`,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}
const icons=['biznis','moda','politika','svijet','putovanja','tehnologija','ljubimci','sigurnost','biznis','politika','svijet']
const previous=archive.map((a,i)=>({...a,type:'Komentar',front:true,route:['obrazovanje','glazba','biznis','kultura','putovanja','okolis','biznis','putovanja','biznis','obrazovanje','biznis'][i],images:a.images||(covers[a.slug]?[covers[a.slug]]:[{path:'/aktual/nermin-photos/'+icons[i%icons.length]+'-800.webp'}])}))
export const oldPhotos=previous.filter(a=>Object.hasOwn(covers,a.slug)).map(a=>({...a,portal:'Aktual Media',ai:true,body:a.paragraphs.join(' '),keywords:a.section,description:a.paragraphs[0].slice(0,160),tags:['#'+a.section.replaceAll(' ','')]}))
const WORLD_EN_CANONICALS=new Set(['/aktual/priopcenja/gnk-asg-and-gnk-dinamo-ltd-reach-across-200-countries-and-territories-ba6b455e7c05/'])
// Published edition articles with permanent URLs, without promoting them to the main homepage.
const EDITION_ONLY_CANONICALS=new Map([
 ['njemacka','/aktual/vijesti/die-ezb-hebt-die-leitzinsen-an-was-sich-am-23-dezember-andert-9b5385680755/'],
 ['nauru','/aktual/vijesti/naoero-s-high-seas-treaty-date-what-changes-on-27-december-4e7ca5569d43/']
])
export function selectDesk(list,country,en=false,editionFanout=false){
 const global=en||!regional.has(country)
 const local=[...list,...previous].filter(a=>a.country===country&&(!en||a.lang==='en')&&(a.front||(editionFanout&&a.url===EDITION_ONLY_CANONICALS.get(country))))
 const world=global?list.filter(a=>a.front&&english(a)).map(a=>({...a,title:english(a)[0],section:english(a)[1],type:kinds[a.type],url:a.url+'en/',lang:'en'})):[]
 const selected=editionFanout?list.find(a=>a.front&&a.lang==='en'&&WORLD_EN_CANONICALS.has(a.url)):null
 const rows=selected?[{...selected,featured:true},...[...local,...world].filter(a=>a.url!==selected.url)]:[...local,...world]
 return rows.slice(0,100).map(a=>({id:a.url,title:a.title,link:a.url,date:a.date,sourceId:'aktual-media',sourceName:'Aktual Media',sourceUrl:host+'/aktual/',image:a.images[0].path,category:a.type+' · '+a.section,language:a.lang,country:a.country,topics:[({medicina:'zdravlje',nauka:'znanost'})[a.route]||a.route],urgent:a.urgent,featured:a.featured}))
}
export function mix(items,desk,limit,tick){
 if(!desk.length)return items.slice(0,limit)
 const head=desk.filter(a=>a.urgent||a.featured)
 const rest=desk.filter(a=>!a.urgent&&!a.featured)
 const start=tick%Math.max(1,rest.length)
 const rows=[...head,...rest.slice(start),...rest.slice(0,start)]
 const feed=items.filter(i=>!desk.some(d=>d.title===i.title||host+d.link===i.link))
 rows.forEach((a,i)=>feed.splice(i*5+(head.length?0:1),0,a))
 return feed.slice(0,limit)
}
export function rail(desk){
 if(!desk.length)return ''
 return '<section class="am-own" aria-label="Aktual Media"><div><strong>AKTUAL MEDIA</strong><a href="/aktual/arhiva/">Arhiva ↗</a></div><div class="am-strip">'+desk.slice(0,18).map(a=>`<a href="${esc(a.link)}" lang="${esc(a.language)}"><img src="${esc(a.image)}" alt="" loading="lazy"><span><small>${esc(a.category)} · ${a.date.slice(8,10)}.${a.date.slice(5,7)}.</small>${esc(a.title)}</span></a>`).join('')+'</div></section>'
}
export function cityInfo(country){
 const [city,lat,lon,tz]=capitals[country]
 return {city,tz,lat,lon}
}
export async function forecast(country){
 const {city,tz,lat,lon}=cityInfo(country)
 const key=new Request(host+'/aktual/api/vrijeme?country='+encodeURIComponent(country))
 const cache=caches.default,old=await cache.match(key)
 if(old)return old
 try{
  const r=await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat='+lat+'&lon='+lon,{headers:{'User-Agent':'AktualMedia/2.0 https://gnk-asg.hr/aktual/'},signal:AbortSignal.timeout(6500)})
  if(!r.ok)throw Error()
  const data=(await r.json()).properties
  const hours=data.timeseries.filter(x=>Date.parse(x.time)>=Date.now()-3600000).slice(0,13)
  if(hours.length<7||Date.parse(hours[0].time)>Date.now()+3600000)throw Error()
  const points=[hours[0],hours[3],hours[6]].map(x=>({time:x.time,temp:Math.round(x.data.instant.details.air_temperature),rain:x.data.next_1_hours?.details?.precipitation_amount,icon:x.data.next_1_hours?.summary?.symbol_code}))
  const result=Response.json({city,tz,points,updated:data.meta.updated_at,source:'MET Norway'},{headers:{'cache-control':'public,max-age=1800'}})
  await cache.put(key,result.clone()).catch(()=>{})
  return result
 }catch{return Response.json({city,tz,error:'unavailable'},{status:503})}
}
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
export async function answer(request,press){
 if(Number(request.headers.get('content-length'))>6000)return Response.json({ok:false},{status:413})
 const d=await request.json().catch(()=>null)
 if(typeof d?.message!=='string'||d.message.length>1000)return Response.json({ok:false},{status:400})
 const q=clean(d.message)
 let ref=new URL(host)
 try{ref=new URL(request.headers.get('referer')||host,host)}catch{}
 const en=ref.searchParams.get('lang')==='en'||/\b(weather|how|where|what|news|latest|search)\b/.test(q)
 const found=Object.keys(editions).find(k=>[k,editions[k].name,editions[k].en,capitals[k][0]].some(n=>(' '+q.replace(/[^\p{L}\p{N}]+/gu,' ')+' ').includes(' '+clean(n)+' ')))
 const key=found||ref.searchParams.get('country'),country=Object.hasOwn(capitals,key)?key:'hrvatska'
 const send=response=>Response.json({ok:true,response,mode:'portal-search'},{headers:{'cache-control':'no-store'}})
 if(/breaking news/.test(q))return send('U gornjoj traci prikazuju se izdvojene vijesti iz trenutačnog izdanja. Klik na naslov otvara izvor.')
 if(/podcast|coins/.test(q))return send('Ne mogu potvrditi aktivnost ove usluge. Za provjerene članke otvori '+host+'/aktual/arhiva/')
 if(/prognoz|vrijeme|weather|temperature|koliko je sati/.test(q)){
  const w=await(await forecast(country)).json(),fmt=t=>new Date(t).toLocaleTimeString('hr',{timeZone:w.tz,hour:'2-digit',minute:'2-digit'})
  return send(w.city+' · '+fmt(Date.now())+'\n'+(w.points?.map(p=>fmt(p.time)+' · '+p.temp+' °C').join('\n')+'\nMET Norway').replace('undefined\nMET Norway','Prognoza trenutačno nije dostupna.'))
 }
 if(en&&/radio|stream/.test(q))return send('Open Aktual Radio and press play. If the station is offline, choose another station.\n'+host+'/aktual/radioaktual')
 if(/radio|stream/.test(q))return send('Otvori Aktual Radio i pritisni Pokreni radio. Ako stanica ne odgovara, odaberi drugu stanicu.\n'+host+'/aktual/radioaktual')
 if(/dinamo/.test(q))return send('GNK Dinamo Ltd · Boulder, Colorado, USA. Profil i podaci na '+host+'/aktual/gnk-dinamo')
 if(/gnk asg/.test(q))return send('GNK ASG d.o.o. ima sjedište u Zagrebu. Profil društva je na '+host+'/aktual/gnk-asg')
 if(/nermin|sefic|tko stoji/.test(q))return send('Nermin Sefić je glavni urednik Aktual Medije. Njegov profil i galerija dostupni su na '+host+'/aktual/nermin-sefic')
 if(/zemal|drzav|agent|rss|sinkron|mreza|kako funkcionira/.test(q))return send('Portal obuhvaća '+Object.keys(editions).length+' izdanja. Poslužitelj provjerava RSS u petominutnim ciklusima, a otvorena stranica traži promjene svakih 30 sekundi. Broj uspješnih izvora vidiš uz odabrano izdanje. Broj aktivnih agenata nije potvrđen.')
 const list=await press.list()
 if(/koliko clanaka|arhiv/.test(q))return send('U sustavu Brze objave V2 trenutno je javno '+list.length+' članaka. Starije naslove pretraži na '+host+'/aktual/arhiva/')
 if(en&&/how many countries|network|editions/.test(q))return send('201 editions are configured. RSS refreshes run in five-minute cycles. The source count reports successful checks separately from saved articles.')
 const terms=q.split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>3)
 const all=en?list.filter(a=>english(a)).map(a=>({...a,title:english(a)[0],section:english(a)[1],url:a.url+'en/'})):[...list,...archive]
 const rank=all.map(a=>({a,n:terms.filter(t=>clean(a.title+' '+a.section).includes(t)).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n)
 const selection=rank.length?rank.map(x=>x.a):en?all:all.filter(x=>x.country===country)
 if(en)return send((rank.length?'Matching articles':'I can search this portal and help with radio or weather. Recent English briefs')+'\n'+selection.slice(0,3).map(a=>a.title+'\n'+host+a.url).join('\n\n'))
 if(rank.length&&/sazmi|sazetak|objasni|o cemu/.test(q)){
  const a=selection[0]
  const summary=a.paragraphs?.[0]||JSON.parse(await press.read(a.url)||'{}').description
  if(summary)return send(a.title+'\n'+summary+'\n'+host+a.url)
 }
 if(!selection.length)return send('Za ovo izdanje nemam lokalni tekst na tu temu. Engleski sažeci dostupni su na '+host+'/aktual/?country='+encodeURIComponent(country)+'&lang=en')
 return send((rank.length?'Pronađeno u arhivi':"Pomažem pretraživati portal, radio i prognozu. Pokušaj s nazivom grada ili temom. Izdvojeno iz redakcije")+'\n'+selection.slice(0,3).map(a=>a.title+'\n'+host+a.url).join('\n\n'))
}

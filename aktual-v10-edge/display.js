import {renderBodyLinks} from './body-links.js'
import {articlePromo} from './edition-promo.js'
import {isRadioPromo,promoTarget,renderRadioPromoCta} from './radio-app.mjs'
import {english,oldPhotos} from './world.js'
import {pairedSibling,pairedNav} from './article-language-pairs.mjs'
import {branding} from './branding.js'
import {cityRows,cityEditionUrls} from './city-owned.mjs'
import {recentOwnRows} from './recent-own-links.mjs'
import {host,root,escape as e} from './press.js'
import editions from './assets/izdanja.json'
// Only the six approved own station campaign records may render this hero CTA.
const stationCampaigns=new Map([
 ["/aktual/priopcenja/synthwave-za-vecer-uz-retro-elektroniku-9013683f42f7/", "synthwave-energy"],
 ["/aktual/priopcenja/classic-rock-gitaristicki-zvuk-na-aktual-radiju-fcf469921fdf/", "usa-rock"],
 ["/aktual/priopcenja/top-hits-pop-izbor-za-svakodnevne-trenutke-2d47121f79c0/", "usa-hits"],
 ["/aktual/priopcenja/lo-fi-za-mirniji-ritam-rada-i-odmora-6fd200af86eb/", "lofi-lounge"],
 ["/aktual/priopcenja/country-glazba-s-folk-i-country-korijenima-7637a63b3b5b/", "usa-country-roots"],
 ["/aktual/priopcenja/jazz-od-glazbenog-predaha-do-soul-ugodjaja-6c7c4cedab58/", "usa-jazz-soul"],
])
const radioPopupTarget='https://gnk-asg.hr/aktual/?radio=1'
function formerStationTarget(a){
 const id=stationCampaigns.get(a.url)
 if(!id||a.portal!=='Aktual Radio'||a.type!=='Priopćenje'||a.section!=='Kultura'||!['hr','en'].includes(a.lang)||!Array.isArray(a.sources))return null
 const target='https://gnk-asg.hr/radio/player/?lang='+a.lang+'&station='+id
 return a.sources.includes(target)?target:null
}
export function stationHeroTarget(a){return formerStationTarget(a)?radioPopupTarget:null}
function popupCampaignArticle(a,oldTarget){
 if(!oldTarget)return a
 const stationNames=new Map([['synthwave-energy','Synthwave'],['usa-rock','Classic Rock'],['usa-hits','Top Hits'],['lofi-lounge','Lo-Fi'],['usa-country-roots','Country'],['usa-jazz-soul','Jazz']])
 const name=stationNames.get(stationCampaigns.get(a.url))
 let body=a.body.split('\n').map(line=>line.trim()===oldTarget?line.replace(oldTarget,radioPopupTarget):line).join('\n')
 if(a.lang==='hr'){
  body=body.replace('Poslušajte naš Aktual Radio – otvorite '+name+' izravno na poveznici:','Otvorite naš Aktual Radio i u izborniku odaberite '+name+':')
  body=body.replace('Otvorite izravnu poveznicu. Ako se reprodukcija ne pokrene automatski u vašem pregledniku, pritisnite gumb za pokretanje radija i prilagodite glasnoću. Dostupnost vanjskog prijenosa može varirati.','Otvorite Aktual Radio, odaberite željenu postaju i sami pokrenite slušanje. Dostupnost vanjskog prijenosa može varirati.')
  if(name==='Jazz')body=body.replace('Fokus postaje je jazz i soul; možete je otvoriti izravno, bez traženja u popisu drugih postaja.','Fokus postaje je jazz i soul; odaberite je u zajedničkom izborniku postaja.')
 }
 return {...a,body,sources:[...new Set(a.sources.map(source=>source===oldTarget?radioPopupTarget:source))]}
}
const busRadioArticle='/aktual/priopcenja/aktual-on-the-road-gnk-asg-explores-a-mobile-radio-tv-and-beverage-campa-008998e0c9f9/'
function popupBusArticle(a){
 if(a.url!==busRadioArticle||a.portal!=='Aktual Media'||a.type!=='Priopćenje'||a.section!=='Ostalo'||a.country!=='sad'||a.lang!=='en'||!Array.isArray(a.sources)||!a.sources.includes('https://gnk-asg.hr/aktual/radioaktual'))return a
 const stationNames=[['Synthwave','synthwave-energy'],['Classic Rock','usa-rock'],['Top Hits','usa-hits'],['Lo-Fi','lofi-lounge'],['Country','usa-country-roots'],['Jazz','usa-jazz-soul']]
 const former=stationNames.map(([name,id])=>[name,'https://gnk-asg.hr/radio/player/?lang=en&station='+id])
 const intro='Each station can already be accessed through its own online player. Open the player and start listening:'
 const lines=a.body.split('\n'),expected=former.map(([name,url])=>name+': '+url)
 // Only the exact existing approved campaign's complete list and instructions.
 if(!lines.some(line=>line.endsWith(intro))||!expected.every(line=>lines.filter(value=>value.trim()===line).length===1))return a
 const byLine=new Map(former.map(([name,url])=>[name+': '+url,name+': '+radioPopupTarget])),oldUrls=new Set(former.map(([,url])=>url))
 const body=lines.map(line=>byLine.has(line.trim())?line.replace(line.trim(),byLine.get(line.trim())):line.endsWith(intro)?line.replace(intro,'Open the Aktual Radio menu, choose one of the six stations below, then start listening when ready. Each link opens the same station menu:'):line).join('\n')
 return {...a,body,sources:[...new Set(a.sources.map(source=>oldUrls.has(source)?radioPopupTarget:source))]}
}
function stationHeroCta(target,en){
 return '<a data-station-hero-cta rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;min-height:56px;margin:12px 0;padding:14px 18px;background:#7527ac;color:#fff;border:2px solid #dcb4ff;border-radius:12px;font:700 clamp(19px,4vw,25px)/1.2 system-ui;text-decoration:underline;text-align:center;outline-offset:4px" href="'+e(target)+'">'+(en?'OPEN RADIO':'OTVORI RADIO')+'</a>'
}
export function links(list){
 return list.map(a=>`<li style="margin:12px 0"><a lang="${e(a.lang)}" style="color:inherit" href="${e(a.url)}">${a.urgent?'🔴 ':a.featured?'★ ':''}${e(a.title)}</a> · ${e(a.type)} / ${e(a.section)}</li>`).join('')
}
export function block(list){
 return list.length?`<section style="background:#131722;color:#f8f6f1;padding:20px 6%;font:17px/1.5 system-ui"><h2>Aktual Media</h2><div data-am-related style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:16px;margin:12px 0">${list.slice(0,20).map(a=>`<a lang="${e(a.lang)}" href="${e(a.url)}" style="color:inherit;background:#202737;border-radius:12px;overflow:hidden;text-decoration:none"><img loading="lazy" src="${e(a.images[0].path)}" alt="" style="display:block;width:100%;aspect-ratio:16/9;object-fit:cover"><small style="display:block;padding:12px 14px 0;color:#ffabb2">Aktual Media · ${e(a.type)} · ${e(a.section)}</small><strong style="display:block;padding:6px 14px 16px;line-height:1.3">${e(a.title)}</strong></a>`).join('')}</div><a href="/aktual/arhiva/" style="color:#ffabb2">Arhiva →</a></section>`:''
}
function newsRadioCta(a){
 if(!['Aktual Media','GNK Aktual'].includes(a.portal)||!['Vijest','Analiza','Komentar','Kolumna'].includes(a.type))return ''
 const [lang,label]=a.lang==='de'?['de','Aktual News Radio · Test']:['hr','bs','sr'].includes(a.lang)?[a.lang,'Aktual News Radio · proba']:['en','Aktual News Radio · trial']
 return '<nav class="am-reader-links" data-am-news-radio aria-label="'+e(label)+'"><a lang="'+e(lang)+'" href="https://aktual-news-radio-3012.astraltern260.chatgpt.site/">'+e(label)+'</a></nav>'
}
export function article(a,list){
 const oldStationTarget=formerStationTarget(a)
 const stationTarget=oldStationTarget?radioPopupTarget:null
 a={...popupBusArticle(popupCampaignArticle(a,oldStationTarget)),brand:branding(a)}
 const radioPromo=!stationTarget&&isRadioPromo(a)
 const url=host+a.url,c=editions[a.country],edition=host+root+'?country='+encodeURIComponent(a.country)+(a.lang==='en'&&c.lang!=='en'?'&lang=en':'')
 const en=a.lang==='en'
 const sibling=pairedSibling(a,list)
 const pairNav=position=>pairedNav(a,sibling,position,e)
 const cityBack=cityRows(list).some(x=>x.url===a.url)?'<nav class="am-reader-links" aria-label="Gradska servisna rubrika"><a href="/aktual/?city=banja-luka">Banja Luka – servisne vijesti</a> · <a lang="en" href="/aktual/?city=banja-luka&amp;lang=en">English service information</a></nav>':''
 const articleHome=a.home==='gnk-aktual'?root:root+a.home
 const articleHomeLabel=a.home==='gnk-aktual'?'Aktual Media':a.portal
 const image=a.images.map(i=>host+i.path),title=a.seo+' | '+a.portal
 const schema={'@context':'https://schema.org','@type':({Vijest:'NewsArticle',Komentar:'OpinionNewsArticle',Analiza:'AnalysisNewsArticle'})[a.type]||'Article',headline:a.title,description:a.description,mainEntityOfPage:url,author:{'@type':a.author==='Aktual Media'?'Organization':'Person',name:a.author},publisher:{'@type':'Organization',name:'Aktual Media',url:host+root},datePublished:a.date,dateModified:a.date,articleSection:a.section,inLanguage:a.lang,contentLocation:{'@type':'Country',name:c.en},image,keywords:[a.section,...a.brand.topics,...a.keywords.split(",")],citation:a.sources}
 const trail={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[[articleHomeLabel,host+articleHome],[c.name,edition],[a.title,url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))}
 const tags=Object.entries({'og:type':'article','og:title':title,'og:url':url,'og:description':a.description,'og:image':image[0],'og:image:alt':a.images[0].alt,'article:published_time':a.date,'article:modified_time':a.date,'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':a.description,'twitter:image':image[0],description:a.description,author:a.author}).map(([k,v])=>`<meta ${/^(og|article):/.test(k)?'property':'name'}="${k}" content="${e(v)}">`).join('')
 const related=list.filter(x=>x.url!==a.url&&x.lang===a.lang&&x.country===a.country).sort((x,y)=>Number(y.section===a.section)-Number(x.section===a.section)).slice(0,3)
 return new Response(`<!doctype html><html lang="${e(a.lang)}" dir="auto"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${url}"><link rel="alternate" hreflang="${e(a.lang)}" href="${url}">${sibling?'<link rel="alternate" hreflang="'+sibling.lang+'" href="'+host+e(sibling.url)+'">':english(a)?'<link rel="alternate" hreflang="en" href="'+url+'en/">':''}${identity(a)}${tags}${a.brand.tags.map(t=>'<meta property="article:tag" content="'+e(t)+'">').join('')}<script type="application/ld+json">${JSON.stringify([schema,trail]).replaceAll('<','\\u003c')}</script>
<style>body{margin:auto;max-width:760px;padding:4vw;background:#10141c;color:#f5f4ed;font:17px/1.6 system-ui;overflow-wrap:anywhere;border-top:6px solid #ff4556}a,b{color:#ffa5a9}h1{font:700 clamp(32px,5vw,56px)/1.07 system-ui;letter-spacing:-.03em}p{font:21px/1.62 Georgia,serif}figure{margin:24px 0}img{width:100%;border-radius:8px}aside,figcaption,footer{font-size:15px;color:#cbd2df}aside{padding:12px;border-left:3px solid #ff4556;background:#202632}article .am-reader-links a,article figcaption a,article footer nav a{display:inline-flex;align-items:center;min-height:44px;max-width:100%;box-sizing:border-box;padding:0 6px;overflow-wrap:anywhere}article .am-reader-links a:focus-visible,article figcaption a:focus-visible,article footer nav a:focus-visible{outline:2px solid #fff;outline-offset:2px}</style>
<nav><a href="${e(articleHome)}">${e(articleHomeLabel)}</a> / <a href="${e(edition)}">${e(c.name)}</a> / <a href="/aktual/${a.route}">${e(a.section)}</a></nav>
<article>${cityBack}${sibling?pairNav('top'):english(a)?'<a href="'+a.url+'en/" lang="en">English brief ↗</a>':''}<h1>${e(a.title)}</h1><h2>${e(a.subtitle)}</h2><b>${a.type}</b> · ${e(a.author)} · <time datetime="${a.date}">${new Date(a.date).toLocaleString('hr-HR',{timeZone:'Europe/Zagreb'})} Zagreb</time>
${a.ai?'<aside>'+(en?'This article was produced by artificial intelligence using the cited sources. It has not undergone human editorial review.':'Tekst je izradila umjetna inteligencija na temelju navedenih izvora. Nije prošao ljudsku uredničku provjeru.')+'</aside>':''}
${newsRadioCta(a)}${a.images.map((i,n)=>`<figure><a href="${radioPromo&&n===0?promoTarget:a.url+'slika-'+(n+1)+'/'}"${radioPromo&&n===0?(a.lang==='en'?' aria-label="Click here to listen"':' aria-label="Klikni ovdje i slušaj radio"'):''}><img ${n?'loading="lazy"':''} src="${i.path}" alt="${e(i.alt)}"></a>${stationTarget&&n===0?stationHeroCta(stationTarget,a.lang==='en'):''}<figcaption>${e(i.credit)} · <a href="${a.url}slika-${n+1}/">${en?'Photo':'Slika'} ${n+1} ↗</a></figcaption>${radioPromo&&n===0?renderRadioPromoCta(a.lang==='en'):''}</figure>`).join('')}
${renderBodyLinks(a.body,e)}
${a.sources.length?'<h3>'+(en?'Sources':'Izvori')+'</h3><div class="am-reader-links">'+a.sources.map(s=>'<a rel="noopener noreferrer" href="'+e(s)+'">'+e(new URL(s).hostname)+'</a>').join(' · ')+'</div>':''}
${pairNav('bottom')}${articlePromo(a,list)}<footer>${footer(a)}</footer></article>${block(related)}<a href="/aktual/arhiva/">${en?'Archive':'Arhiva'}</a></html>`,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}
// Only advance the canonical home entry from the newest story in its actual
// server-rendered, guarded recent-own section. No clock/mtime-derived lastmod.
function homeSitemapLastmod(xml,list,now=Date.now()){
 const newest=recentOwnRows(list,now)[0];if(!newest)return xml;
 const loc='<loc>'+host+root+'</loc>';
 const matches=[...xml.matchAll(/<url(?:\s[^>]*)?>[\s\S]*?<\/url>/g)].filter(m=>m[0].includes(loc));
 if(matches.length!==1)return xml;
 const m=matches[0],entry=m[0],dates=[...entry.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)];
 if(dates.length!==1)return xml;
 const oldAt=Date.parse(dates[0][1]);
 if(!Number.isFinite(oldAt)||oldAt>now||newest.at<=oldAt)return xml;
 const updated=entry.replace(dates[0][0],'<lastmod>'+newest.published+'</lastmod>');
 return xml.slice(0,m.index)+updated+xml.slice(m.index+entry.length);
}
function citySitemapEntry(list,xml,now=Date.now()){
 const rows=cityRows(list,now);
 if(!rows.length)return '';
 const lastmod=new Date(rows[0].at).toISOString();
 return cityEditionUrls().filter(url=>!xml.includes('<loc>'+e(url)+'</loc>')&&!xml.includes('<loc>'+url+'</loc>')).map(url=>'<url><loc>'+e(url)+'</loc><lastmod>'+lastmod+'</lastmod></url>').join('');
}
export async function expand(response,p,list){
 if(!response.ok)return response
 const rss=p==='api/rss/central',news=p==='news-sitemap.xml',images=p==='image-sitemap.xml'
 const entries=list.filter(a=>!news||(a.type==='Vijest'&&Date.parse(a.date)>Date.now()-172800000)).slice(0,news?950:rss?100:49000).map(a=>{
 const url=host+a.url
 if(rss)return `<item><title>${e(a.title)}</title><media:thumbnail url="${host}${e(a.images[0].path)}"/><link>${url}</link><guid>${url}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate></item>`
 const photos=news?'':a.images.map((img,n)=>`<url><loc>${url}slika-${n+1}/</loc><lastmod>${a.date}</lastmod>${images?'<image:image><image:loc>'+host+img.path+'</image:loc></image:image>':''}</url>`).join('')
 return `<url><loc>${url}</loc><lastmod>${a.date}</lastmod>${images?a.images.map(i=>'<image:image><image:loc>'+host+i.path+'</image:loc></image:image>').join(''):news?`<news:news><news:publication><news:name>Aktual Media</news:name><news:language>${e(a.lang)}</news:language></news:publication><news:publication_date>${a.date}</news:publication_date><news:title>${e(a.title)}</news:title></news:news>`:''}</url>`+photos+(!images&&!news&&english(a)?'<url><loc>'+url+'en/</loc><lastmod>'+a.date+'</lastmod></url>':'')
 }).join('')
 const legacy=rss||news?'':oldPhotos.map(a=>{
 const url=host+a.url
 const pic='<image:image><image:loc>'+host+a.images[0].path+'</image:loc></image:image>'
 return (images?'<url><loc>'+url+'</loc>'+pic+'</url>':'')+'<url><loc>'+url+'slika-1/</loc>'+(images?pic:'')+'</url>'
 }).join('')
 let xml=await response.text()
 if(p==='sitemap.xml'){
  xml=homeSitemapLastmod(xml,list);
  const categories=['drustvo','ostalo'].map(route=>host+root+route).filter(url=>!xml.includes('<loc>'+url+'</loc>'))
  xml=xml.replace('</urlset>',()=>categories.map(url=>'<url><loc>'+url+'</loc></url>').join('')+citySitemapEntry(list,xml)+'</urlset>')
 }
 xml=rss?xml.replace('<item>',()=>entries+'<item>'):xml.replace('</urlset>',()=>entries+legacy+'</urlset>')
 const h=new Headers(response.headers);h.delete('content-length');h.delete('etag');h.delete('content-encoding');h.set('cache-control','no-store');return new Response(xml,{headers:h})
}

function identity(a){
 const c=editions[a.country]
 const terms=[...new Set([...a.brand.keywords,c.name])]
 return `<meta name="publisher" content="Aktual Media"><meta name="application-name" content="Aktual Media"><meta name="language" content="${e(a.lang)}"><meta name="referrer" content="strict-origin-when-cross-origin"><meta property="og:site_name" content="${e(a.portal)}"><meta name="geo.region" content="${e(c.code)}"><meta name="geo.placename" content="${e(c.name)}"><meta name="keywords" content="${e(terms.join(', '))}">`
}
export function photoPage(a,n){
 a={...a,brand:branding(a)}
 const i=a.images[n]
 if(!i)return new Response(null,{status:404})
 const page=host+a.url+'slika-'+(n+1)+'/',src=host+i.path,canonical=host+a.url
 const title=i.alt+' · '+(n+1)+' | '+a.portal
 const description=i.alt+' — '+a.description
 const object={'@context':'https://schema.org','@type':'ImageObject',name:i.alt,keywords:[a.section,...a.brand.topics],description:a.description,contentUrl:src,url:page,creditText:i.credit||undefined,caption:i.alt,datePublished:a.date,inLanguage:a.lang,isPartOf:{'@type':'Article',url:canonical,headline:a.title},publisher:{'@type':'Organization',name:'Aktual Media'}}
 const ld=JSON.stringify(object).replaceAll('<','\\u003c')
 const nav=a.images.map((item,k)=>k===n?'<b>'+(k+1)+'</b>':'<a href="'+a.url+'slika-'+(k+1)+'/">'+(k+1)+'</a>').join('　')
 return new Response(`<!doctype html><html lang="${e(a.lang)}" dir="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title>
 <meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${page}"><link rel="alternate" hreflang="${e(a.lang)}" href="${page}">
 ${identity(a)}<meta name="description" content="${e(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${page}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:image" content="${src}"><meta property="og:image:alt" content="${e(i.alt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(title)}"><meta name="twitter:description" content="${e(description)}"><meta name="twitter:image" content="${src}"><meta name="twitter:image:alt" content="${e(i.alt)}"><script type="application/ld+json">${ld}</script>
 <style>body{margin:auto;max-width:1060px;padding:4vw;background:#10141c;color:#faf8f1;font:17px/1.6 system-ui;overflow-wrap:anywhere;border-top:6px solid #ff4556}a,b{color:#ffa5a9}figure{margin:24px 0}img{width:100%;max-height:80vh;object-fit:contain;background:#080b11}h1{font-size:clamp(28px,4vw,48px);line-height:1.08}small,figcaption{color:#cbd2df}main small nav a{display:inline-flex;align-items:center;min-height:44px;max-width:100%;box-sizing:border-box;padding:0 6px;overflow-wrap:anywhere}main small nav a:focus-visible{outline:2px solid #fff;outline-offset:2px}</style></head>
 <body><nav><a href="/aktual/">AKTUAL MEDIA</a>　/　${e(a.section)}　/　${nav}</nav><main><h1>${e(i.alt)}</h1><figure><a href="${src}"><img fetchpriority="high" src="${src}" alt="${e(i.alt)}"></a><figcaption>${e(i.credit)} · <time datetime="${a.date}">${a.date.slice(0,10)}</time></figcaption></figure>
 <h2><a href="${canonical}">${e(a.title)}</a></h2><p>${e(a.subtitle||a.description)}</p>${a.ai?'<p>'+(a.lang==='en'?'The accompanying text was produced with the assistance of artificial intelligence.':'Popratni tekst izrađen je uz pomoć umjetne inteligencije.')+'</p>':''}<small>${footer(a)}</small></main></body></html>`,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}

function footer(a){
 return `<div style="border-top:1px solid #485263;margin:28px 0;padding-top:16px"><strong>${e(a.brand.subject.join(' '))}</strong>
 <nav aria-label="Aktual Media" style="margin:14px 0"><a href="/aktual/">Aktual Media</a> · <a href="/aktual/radioaktual">Aktual Radio</a> · <a href="/aktual/nermin-sefic">Nermin Sefić</a><br><a href="/aktual/gnk-asg">GNK ASG · Zagreb, Hrvatska</a> · <a href="/aktual/gnk-dinamo">GNK Dinamo Ltd · Boulder, USA</a></nav>
 <small>${e(a.brand.identity.join(' '))}</small></div>`
}

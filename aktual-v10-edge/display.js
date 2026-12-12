import {host,root,escape as e} from './press.js'
import editions from './assets/izdanja.json'
export function links(list){
 return list.map(a=>`<li style="margin:12px 0"><a lang="${e(a.lang)}" style="color:inherit" href="${e(a.url)}">${a.urgent?'🔴 ':a.featured?'★ ':''}${e(a.title)}</a> · ${e(a.type)} / ${e(a.section)}</li>`).join('')
}
export function block(list){
 return list.length?`<section style="background:#131722;color:#f8f6f1;padding:20px 6%;font:17px/1.5 system-ui"><h2>Aktual Media</h2><ul>${links(list.slice(0,20))}</ul><a href="/aktual/arhiva/" style="color:#ffabb2">Arhiva →</a></section>`:''
}
export function article(a,list){
 const url=host+a.url,c=editions[a.country],edition=host+root+'?country='+encodeURIComponent(a.country)+(a.lang==='en'&&c.lang!=='en'?'&lang=en':'')
 const image=a.images.map(i=>host+i.path),title=a.seo+' | '+a.portal
 const schema={'@context':'https://schema.org','@type':({Vijest:'NewsArticle',Komentar:'OpinionNewsArticle',Analiza:'AnalysisNewsArticle'})[a.type]||'Article',headline:a.title,description:a.description,mainEntityOfPage:url,author:{'@type':a.author==='Aktual Media'?'Organization':'Person',name:a.author},publisher:{'@type':'Organization',name:'Aktual Media',url:host+root},datePublished:a.date,dateModified:a.date,articleSection:a.section,inLanguage:a.lang,contentLocation:{'@type':'Country',name:c.en},image,keywords:a.keywords,citation:a.sources}
 const trail={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[[a.portal,host+root+a.home],[c.name,edition],[a.title,url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))}
 const tags=Object.entries({'og:type':'article','og:title':title,'og:url':url,'og:description':a.description,'og:image':image[0],'og:image:alt':a.images[0].alt,'article:published_time':a.date,'article:modified_time':a.date,'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':a.description,'twitter:image':image[0],description:a.description,keywords:a.keywords,author:a.author}).map(([k,v])=>`<meta ${/^(og|article):/.test(k)?'property':'name'}="${k}" content="${e(v)}">`).join('')
 const related=list.filter(x=>x.url!==a.url&&x.lang===a.lang&&x.country===a.country&&x.section===a.section).slice(0,5)
 return new Response(`<!doctype html><html lang="${e(a.lang)}" dir="auto"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${url}"><link rel="alternate" hreflang="${e(a.lang)}" href="${url}">${tags}<script type="application/ld+json">${JSON.stringify([schema,trail]).replaceAll('<','\\u003c')}</script>
<style>body{margin:auto;max-width:760px;padding:4vw;background:#10141c;color:#f5f4ed;font:17px/1.6 system-ui;overflow-wrap:anywhere;border-top:6px solid #ff4556}a,b{color:#ffa5a9}h1{font:700 clamp(32px,5vw,56px)/1.07 system-ui;letter-spacing:-.03em}p{font:21px/1.62 Georgia,serif}figure{margin:24px 0}img{width:100%;border-radius:8px}aside,figcaption,footer{font-size:15px;color:#cbd2df}aside{padding:12px;border-left:3px solid #ff4556;background:#202632}</style>
<nav><a href="/aktual/${a.home}">${e(a.portal)}</a> / <a href="${e(edition)}">${e(c.name)}</a> / <a href="/aktual/${a.route}">${e(a.section)}</a></nav>
<article><h1>${e(a.title)}</h1><h2>${e(a.subtitle)}</h2><b>${a.type}</b> · ${e(a.author)} · <time datetime="${a.date}">${new Date(a.date).toLocaleString('hr-HR',{timeZone:'Europe/Zagreb'})} Zagreb</time>
${a.ai?'<aside>Tekst je izradila umjetna inteligencija na temelju navedenih izvora. Nije prošao ljudsku uredničku provjeru.</aside>':''}
${a.images.map((i,n)=>`<figure><img ${n?'loading="lazy"':''} src="${i.path}" alt="${e(i.alt)}"><figcaption>${e(i.credit)}</figcaption></figure>`).join('')}
${a.body.split(/\n+/).map(t=>'<p>'+e(t)+'</p>').join('')}
${a.sources.length?'<h3>Izvori</h3>'+a.sources.map(s=>'<a rel="noopener noreferrer" href="'+e(s)+'">'+e(new URL(s).hostname)+'</a>').join(' · '):''}
<footer>${e(a.tags.join(' '))}<br>Urednički identitet · Nermin Sefić / Aktual Media</footer></article>${block(related)}<a href="/aktual/arhiva/">Arhiva</a></html>`,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}})
}
export async function expand(response,p,list){
 if(!response.ok||!list.length)return response
 const rss=p==='api/rss/central',news=p==='news-sitemap.xml',images=p==='image-sitemap.xml'
 const entries=list.filter(a=>!news||(a.type==='Vijest'&&Date.parse(a.date)>Date.now()-172800000)).slice(0,news?950:rss?100:49000).map(a=>{
 const url=host+a.url
 if(rss)return `<item><title>${e(a.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate></item>`
 return `<url><loc>${url}</loc><lastmod>${a.date}</lastmod>${images?a.images.map(i=>'<image:image><image:loc>'+host+i.path+'</image:loc></image:image>').join(''):news?`<news:news><news:publication><news:name>Aktual Media</news:name><news:language>${e(a.lang)}</news:language></news:publication><news:publication_date>${a.date}</news:publication_date><news:title>${e(a.title)}</news:title></news:news>`:''}</url>`
 }).join('')
 let xml=await response.text()
 xml=rss?xml.replace('<item>',()=>entries+'<item>'):xml.replace('</urlset>',()=>entries+'</urlset>')
 const h=new Headers(response.headers);h.delete('content-length');h.delete('etag');h.delete('content-encoding');h.set('cache-control','no-store');return new Response(xml,{headers:h})
}

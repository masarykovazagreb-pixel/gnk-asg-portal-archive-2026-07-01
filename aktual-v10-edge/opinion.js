import stories from './editorial.json'
const locale={
 hrvatska:['Hrvatska','Komentar','Izvori','Ostali komentari','Tekst je izradila umjetna inteligencija na temelju dolje navedenih izvora. Nije prošao ljudsku uredničku provjeru.'],
 bih:['Bosna i Hercegovina','Komentar','Izvori','Ostali komentari','Tekst je generisala umjetna inteligencija bez ljudske uredničke provjere.'],
 slovenija:['Slovenija','Komentar','Viri','Drugi komentarji','Besedilo je ustvarila umetna inteligenca brez človeškega uredniškega pregleda.'],
 srbija:['Srbija','Komentar','Izvori','Ostali komentari','Tekst je generisala veštačka inteligencija bez ljudske uredničke provere.'],
 'crna-gora':['Crna Gora','Komentar','Izvori','Ostali komentari','Tekst je generisala vještačka inteligencija bez ljudske uredničke provjere.'],
 makedonija:['Северна Македонија','Коментар','Извори','Други коментари','Текстот е создаден со вештачка интелигенција без човечка уредничка проверка.'],
 kosovo:['Kosovë','Koment','Burimet','Komente të tjera','Teksti është krijuar nga inteligjenca artificiale pa verifikim nga redaktor njerëzor.']
}
const host='https://gnk-asg.hr'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function cards(country){
 return stories.filter(a=>a.country===country).map(({title,url,section,date})=>({title,url,section,date}))
}
export function render(path,headers){
 const a=stories.find(x=>x.url===path)
 if(!a)return new Response(null,{status:404})
 const [country,comment,refs,more,notice]=locale[a.country]
 const url=host+path,t=esc(a.title),description=esc(a.paragraphs[0].slice(0,160))+'…'
 const image=host+'/aktual/nermin-photos/aktual-media-hr-1200.webp'
 const schema={'@context':'https://schema.org','@type':'OpinionNewsArticle',headline:a.title,articleSection:a.section,description:a.paragraphs[0],isPartOf:{'@id':host+'/aktual/#website'},datePublished:a.date,inLanguage:a.lang,mainEntityOfPage:url,citation:a.sources.map(x=>x.link),publisher:{'@type':'Organization',name:'Aktual Media'}}
 return new Response(`<!doctype html><html lang="${a.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t} | Aktual Media</title><link rel="canonical" href="${url}"><link rel="alternate" hreflang="${a.lang}" href="${url}"><meta name="description" content="${description}"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:site_name" content="Aktual Media"><meta property="article:published_time" content="${a.date}"><meta property="article:section" content="${esc(a.section)}"><meta property="article:tag" content="Aktual Media"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}"><meta property="og:url" content="${url}"><meta property="og:title" content="${t}"><meta property="og:type" content="article"><meta property="og:description" content="${description}"><script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<style>body{background:#10141c;color:#f5f4ed;margin:0 auto;padding:4vw;max-width:730px;font:18px/1.6 system-ui;border-top:5px solid #ee354a}a{color:inherit;text-underline-offset:.2em}a:hover,b{color:#ff6876}nav,aside{color:#c6ccd8;font-size:15px}h1{font-size:clamp(34px,5vw,57px);line-height:1.04;letter-spacing:-.04em}p{font:21px/1.65 Georgia,serif}p:first-of-type{font-weight:bold}aside{padding:18px 0;border-block:1px solid #434c5f}li{margin:12px 0}</style></head>
<body><nav><a href="/aktual/">AKTUAL MEDIA</a>　/　<a href="/aktual/?country=${a.country}">${country}</a></nav><main><article><h1>${t}</h1><b>${comment} · ${esc(a.section)}</b> · <time datetime="${a.date}">${a.date.slice(0,10)}</time><aside>${notice}</aside>${a.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')}<h2>${refs}</h2><ul>${a.sources.map(s=>'<li><a href="'+esc(s.link)+'">'+esc(s.name)+' — '+esc(s.title)+'</a></li>').join('')}</ul></article><h2>${more}</h2><ul>${stories.filter(s=>s!==a&&s.country===a.country).slice(0,8).map(s=>'<li><a href="'+s.url+'">'+esc(s.title)+'</a></li>').join('')}</ul></main><nav><a href="/aktual/">#AktualMedia</a> · <a href="/aktual/radioaktual">#RadioAktual</a> · <a href="/aktual/gnk-asg">#GNKASG</a></nav></body></html>`,{headers:{...headers,'content-type':'text/html;charset=utf-8'}})
}
export async function syndicate(asset,p,headers){
 const rss=p==='api/rss/central',news=p==='news-sitemap.xml'
 const r=await asset(rss?'/api-rss-central':'/'+p)
 if(!r.ok)return r
 let xml=await r.text()
 if(news)xml=xml.replace(/<url>[\s\S]*?<\/url>/g,entry=>Date.parse(entry.match(/<news:publication_date>(.*?)</)?.[1])>Date.now()-172800000?entry:'')
 const extra=stories.filter(a=>!news||Date.parse(a.date)>Date.now()-172800000).map(a=>{
  const loc=host+a.url,title=locale[a.country][1]+' · '+esc(a.title)
  if(rss)return `<item><title>${title}</title><link>${loc}</link><guid>${loc}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate></item>`
  return `<url><loc>${loc}</loc><lastmod>${a.date}</lastmod>${news?`<news:news><news:publication><news:name>Aktual Media</news:name><news:language>${a.lang}</news:language></news:publication><news:publication_date>${a.date}</news:publication_date><news:title>${title}</news:title></news:news>`:''}</url>`
 }).join('')
 return new Response(rss?xml.replace('<item>',()=>extra+'<item>'):xml.replace('</urlset>',()=>extra+'</urlset>'),{headers:{...headers,'content-type':rss?'application/rss+xml;charset=utf-8':'application/xml;charset=utf-8'}})
}

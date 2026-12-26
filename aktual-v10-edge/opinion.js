import {articleDescription} from './article-topics.mjs'
import covers from './covers.json' with {type:'json'}
import {branding} from './branding.js'
import stories from './editorial.json' with {type:'json'}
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
function renderReviewed(a,path,headers){
 const url=host+path, title=esc(a.title), desc=esc(a.description), author=esc(a.author.name)
 const imgs=a.images.map(i=>'<figure><img src="'+esc(i.path)+'" alt="'+esc(i.alt)+'" width="'+i.width+'" height="'+i.height+'" loading="lazy"></figure>')
 const card=host+a.images[0].path
 const schema={'@context':'https://schema.org','@type':'OpinionNewsArticle',headline:a.title,description:a.description,datePublished:a.date,inLanguage:'hr',mainEntityOfPage:url,author:{'@type':a.author.kind,name:a.author.name},publisher:{'@type':'Organization',name:'Aktual Media'},image:a.images.map(i=>host+i.path),citation:a.sources.map(x=>x.link)}
 const metas=(attr,rows)=>rows.map(([k,v])=>'<meta '+attr+'="'+k+'" content="'+esc(v)+'">').join('')
 const social=metas('property',[['og:title',a.title],['og:description',a.description],['og:site_name','Aktual Media'],['og:url',url],['og:type','article'],['og:image',card],['og:image:alt',a.images[0].alt],['article:published_time',a.date]])
 const tw=metas('name',[['twitter:card','summary_large_image'],['twitter:title',a.title],['twitter:description',a.description],['twitter:image',card],['twitter:image:alt',a.images[0].alt]])
 const refs=a.sources.map(s=>'<li><a href="'+esc(s.link)+'" rel="noopener noreferrer">'+esc(s.name)+' · '+esc(s.title)+'</a></li>').join('')
 const body=a.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')
 const ld=JSON.stringify(schema).replaceAll('<','\\u003c')
 const tags=a.hashtags.map(t=>'<span>'+esc(t)+'</span>').join(' ')
 const styles='body{background:#10141c;color:#f5f4ed;margin:0 auto;padding:4vw;max-width:730px;font:18px/1.6 system-ui;border-top:5px solid #ee354a}a{color:inherit;text-underline-offset:.2em}figure{margin:1rem 0}img{width:100%;height:auto}h1{font-size:clamp(34px,5vw,57px);line-height:1.04}p{font:21px/1.65 Georgia,serif}nav,aside{color:#c6ccd8;font-size:15px}'
 const page='<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | Aktual Media</title><link rel="canonical" href="'+url+'"><meta name="description" content="'+desc+'"><meta name="author" content="'+author+'"><meta name="robots" content="index,follow,max-image-preview:large">'+social+tw+'<script type="application/ld+json">'+ld+'</script><style>'+styles+'</style></head><body><nav><a href="/aktual/">AKTUAL MEDIA</a> / <a href="/aktual/?country=hrvatska">Hrvatska</a></nav><main><article><h1>'+title+'</h1><p>Komentar · '+author+' · <time datetime="'+esc(a.date)+'">'+esc(a.date.slice(0,10))+'</time></p>'+imgs[0]+body+imgs.slice(1).join('')+'<aside>'+tags+'</aside>'+(refs?'<h2>Izvori</h2><ul>'+refs+'</ul>':'')+'</article></main></body></html>'
 return new Response(page,{headers:{...headers,'content-type':'text/html;charset=utf-8'}})
}
export function cards(country){
 return stories.filter(a=>a.country===country).map(({title,url,section,date})=>({title,url,section,date}))
}
export function render(path,headers){
 const a=stories.find(x=>x.url===path)
 if(!a)return new Response(null,{status:404})
 if(a.kind==='reviewed-comment')return renderReviewed(a,path,headers)
 const [country,comment,refs,more,notice]=locale[a.country]
 const url=host+path,t=esc(a.title),description=esc(articleDescription({body:a.paragraphs[0]}))
 const cover=covers[a.slug]
 const image=host+(cover?.path||'/aktual/nermin-photos/aktual-media-hr-1200.webp')
 const brand=branding({...a,portal:'Aktual Media',body:a.paragraphs.join(' '),keywords:a.section,tags:['#'+a.section.replaceAll(' ','')]})
 const schema={'@context':'https://schema.org','@type':'OpinionNewsArticle','@id':url+'#article',url,headline:a.title,image,keywords:brand.terms,author:{'@type':'Organization',name:'Aktual Media'},articleSection:a.section,description:articleDescription({body:a.paragraphs[0]}),isPartOf:{'@id':host+'/aktual/#website'},datePublished:a.date,inLanguage:a.lang,mainEntityOfPage:url,citation:a.sources.map(x=>x.link),publisher:{'@type':'Organization',name:'Aktual Media'}}
 return new Response(`<!doctype html><html lang="${a.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t} | Aktual Media</title><link rel="canonical" href="${url}"><link rel="alternate" hreflang="${a.lang}" href="${url}"><meta name="description" content="${description}"><meta name="keywords" content="${esc(brand.terms.join(', '))}"><meta name="author" content="Aktual Media"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:site_name" content="Aktual Media"><meta property="article:published_time" content="${a.date}"><meta property="article:section" content="${esc(a.section)}">${brand.subject.map(t=>'<meta property="article:tag" content="'+esc(t)+'">').join('')}${cover?'<meta property="og:image:alt" content="'+esc(cover.alt)+'"><meta name="twitter:image:alt" content="'+esc(cover.alt)+'">':''}<meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}"><meta property="og:url" content="${url}"><meta property="og:title" content="${t}"><meta property="og:type" content="article"><meta property="og:description" content="${description}"><script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<style>body{background:#10141c;color:#f5f4ed;margin:0 auto;padding:4vw;max-width:730px;font:18px/1.6 system-ui;border-top:5px solid #ee354a}a{color:inherit;text-underline-offset:.2em}a:hover,b{color:#ff6876}nav,aside{color:#c6ccd8;font-size:15px}h1{font-size:clamp(34px,5vw,57px);line-height:1.04;letter-spacing:-.04em}p{font:21px/1.65 Georgia,serif}p:first-of-type{font-weight:bold}aside{padding:18px 0;border-block:1px solid #434c5f}li{margin:12px 0}</style></head>
<body><nav><a href="/aktual/">AKTUAL MEDIA</a>　/　<a href="/aktual/?country=${a.country}">${country}</a></nav><main><article><h1>${t}</h1><b>${comment} · ${esc(a.section)}</b> · <time datetime="${a.date}">${a.date.slice(0,10)}</time><aside>${notice}</aside>${cover?'<a href="'+a.url+'slika-1/"><img style="width:100%;margin-top:20px;border-radius:12px" src="'+image+'" alt="'+esc(cover.alt)+'"></a><small>'+esc(cover.credit)+'</small>':''}${a.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')}<h2>${refs}</h2><ul>${a.sources.map(s=>'<li><a href="'+esc(s.link)+'">'+esc(s.name)+' — '+esc(s.title)+'</a></li>').join('')}</ul></article><h2>${more}</h2><ul>${stories.filter(s=>s!==a&&s.kind!=='reviewed-comment'&&s.country===a.country).slice(0,8).map(s=>'<li><a href="'+s.url+'">'+esc(s.title)+'</a></li>').join('')}</ul></main><div data-nosnippet><nav style="overflow-wrap:anywhere">${esc([...new Set([...brand.subject,...brand.identity])].join(' '))}<br><a href="/aktual/nermin-sefic">Nermin Sefić</a> · <a href="/aktual/radioaktual">Aktual Radio</a> · <a href="/aktual/gnk-asg">GNK ASG</a> · <a href="/aktual/gnk-dinamo">GNK Dinamo Ltd</a></nav></div></body></html>`,{headers:{...headers,'content-type':'text/html;charset=utf-8'}})
}
export async function syndicate(asset,p,headers){
 const rss=p==='api/rss/central',news=p==='news-sitemap.xml'
 const r=await asset(rss?'/api-rss-central':'/'+p)
 if(!r.ok)return r
 let xml=await r.text()
 if(news)xml=xml.replace(/<url>[\s\S]*?<\/url>/g,entry=>Date.parse(entry.match(/<news:publication_date>(.*?)</)?.[1])>Date.now()-172800000?entry:'')
 const extra=stories.filter(a=>!news||(a.type==='Vijest'&&Date.parse(a.date)>Date.now()-172800000)).map(a=>{
  const loc=host+a.url,title=locale[a.country][1]+' · '+esc(a.title)
  if(rss)return `<item><title>${title}</title><media:thumbnail url="${host}${esc(covers[a.slug].path)}"/><link>${loc}</link><guid>${loc}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate></item>`
  return `<url><loc>${loc}</loc><lastmod>${a.date}</lastmod>${news?`<news:news><news:publication><news:name>Aktual Media</news:name><news:language>${a.lang}</news:language></news:publication><news:publication_date>${a.date}</news:publication_date><news:title>${title}</news:title></news:news>`:''}</url>`
 }).join('')
 return new Response(rss?xml.replace('</channel>',()=>extra+'</channel>'):xml.replace('</urlset>',()=>extra+'</urlset>'),{headers:{...headers,'content-type':rss?'application/rss+xml;charset=utf-8':'application/xml;charset=utf-8'}})
}

// Render internal links from the same publication snapshot as the article routes.
export function editionLinks(country){
 const articles=stories.filter(a=>a.country===country).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5)
 if(!articles.length)return ''
 const [name,label]=locale[country]
 const links=articles.map(a=>`<li style="border-top:1px solid #41434b;padding:12px 0"><a style="color:#fafafa;text-decoration:underline;text-underline-offset:4px" href="${esc(a.url)}">${esc(a.title)}</a></li>`).join('')
 return `<section data-edition-links="${esc(country)}" lang="${esc(articles[0].lang)}" style="background:#101217;padding:24px 5%;font:17px/1.5 system-ui"><div style="max-width:920px;margin:auto"><h2 style="color:#ff9ba4;font:bold 20px system-ui;margin-bottom:14px">${esc(name)} · ${esc(label)}</h2><ul style="list-style:none;padding:0;margin:0">${links}</ul></div></section>`
}

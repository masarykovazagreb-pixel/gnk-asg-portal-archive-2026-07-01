const root='/aktual/'
const origin='https://gnk-asg.hr'
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
const route=/^\/aktual\/(?:vijesti|analize|intervjui|kolumne|komentari|priopcenja|objave)\/[a-z0-9-]+-[0-9a-f]{12}\/$/
export const feedPath=(country,english=false)=>root+'api/rss/'+encodeURIComponent(country)+(english?'?lang=en':'')
export function editionFeed(country,mode,list,catalog,now=Date.now()){
 if(!Object.hasOwn(catalog,country)||!['local','en'].includes(mode))return null
 const edition=catalog[country],lang=mode==='en'?'en':edition.lang
 const home=origin+root+'?country='+encodeURIComponent(country)+(mode==='en'?'&lang=en':'')
 const self=origin+feedPath(country,mode==='en')
 const seen=new Set()
 const rows=list.filter(a=>a.country===country&&a.lang===lang&&route.test(a.url)&&typeof a.title==='string'&&a.title.trim()&&Number.isFinite(Date.parse(a.date))&&Date.parse(a.date)<=now)
   .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
   .filter(a=>!seen.has(a.url)&&seen.add(a.url)).slice(0,50)
 const title='Aktual Media | '+(mode==='en'?edition.en:edition.name)
 const description=mode==='en'?'Original published articles in English.':'Aktual Media • '+edition.name+' ('+lang+')'
 return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>'+esc(title)+'</title><link>'+esc(home)+'</link><description>'+esc(description)+'</description><language>'+esc(lang)+'</language><atom:link rel="self" type="application/rss+xml" href="'+esc(self)+'"/>'+rows.map(a=>{
   const url=origin+a.url
   return '<item><title>'+esc(a.title)+'</title><link>'+esc(url)+'</link><guid isPermaLink="true">'+esc(url)+'</guid><pubDate>'+new Date(a.date).toUTCString()+'</pubDate></item>'
 }).join('')+'</channel></rss>'
}
export function attachEditionRss(html,country,english){
 const path=feedPath(country,english)
 const absolute=origin+path
 return html.replaceAll(origin+root+'api/rss/central"',absolute+'"')
   .replaceAll(origin+root+'api/rss/central\\\"',absolute+'\\\"')
   .replaceAll('href="'+root+'api/rss/central" target="_blank" rel="noopener noreferrer">📰 RSS feed',
               'href="'+path+'">📰 '+(english?'Edition RSS':'RSS izdanja'))
}

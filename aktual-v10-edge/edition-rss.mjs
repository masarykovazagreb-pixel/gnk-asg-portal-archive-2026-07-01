// Rebased from PR #617 (3150f01ee2ed30c9d3214d0e81a064c9c27f250b).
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
// Pull only the RSS client hunk from #617; leave its broader navigation/SOC changes untouched.
const oldChunk='0jgql-vm-3vht.js'
export const rssChunk=oldChunk.replace('.js','-edition-rss-v1.js')
export const oldRssChunk=oldChunk
const oldLink='className:"pl-side-link",href:"/aktual/api/rss/central",target:"_blank",rel:"noopener noreferrer",children:"📰 RSS feed"'
const newLink='className:"pl-side-link",href:i?"/aktual/api/rss/"+encodeURIComponent(i)+(E?"?lang=en":""):"/aktual/api/rss/central",target:i?void 0:"_blank",rel:i?void 0:"noopener noreferrer",children:i?(E?"📰 Edition RSS":"📰 RSS izdanja"):"📰 RSS feed"'
export function patchRssClient(s){
 // This rewriter is pinned to one known client chunk. On source drift fail closed.
 if(s.split(oldLink).length!==2)return null
 return s.replace(oldLink,newLink)
}
const normalizeLang=x=>x==='srp'?'sr':x
export function localEditionLang(html,country,mode,catalog){
 if(mode!=='local'||!Object.hasOwn(catalog,country))return null
 const expected=catalog[country].lang
 if(typeof expected!=='string'||!/^[a-z]{2,3}$/.test(expected))return null
 // The metadata must already represent the same editorial language. Don't
 // invent an English SSR page or relabel inconsistent regional metadata.
 const meta=html.match(/<meta\b[^>]*\bproperty="og:locale"\s+content="([a-z]{2,3})"[^>]*>/i)
 return normalizeLang(meta?.[1])===expected?expected:null
}
export function patchEditionPage(html,country,mode,catalog){
 const rewritten=html.replaceAll(oldChunk,rssChunk)
 if(!Object.hasOwn(catalog,country)||!['local','en'].includes(mode))return rewritten
 const patched=attachEditionRss(rewritten,country,mode==='en')
 const lang=localEditionLang(html,country,mode,catalog)
 if(!lang)return patched
 // The Next/React Flight inline root layout also contains html.lang. Keep
 // the single serialized root property aligned with SSR without modifying
 // unrelated lang fields or claiming a different locale for EN toggles.
 return patched.replace(/(<html\b[^>]*\blang=")[^"]*(")/i,(_,a,b)=>a+lang+b)
   .replace(/(\[\\"\$\\",\\"html\\",null,\{\\"lang\\":\\")[a-z]{2,3}(\\")/,(_,a,b)=>a+lang+b)
}

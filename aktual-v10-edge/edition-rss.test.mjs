import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {editionFeed,attachEditionRss,localEditionLang,patchEditionPage,patchRssClient,rssChunk,oldRssChunk} from './edition-rss.mjs'
const catalog=JSON.parse(readFileSync(new URL('./assets/izdanja.json',import.meta.url)))
const date='2026-12-20T08:00:00Z',now=Date.parse('2026-12-24T11:30:00Z')
const HR={country:'hrvatska',lang:'hr',url:'/aktual/vijesti/hr-abc012345def/',date,title:'Naslov & ABC < 5'}
const EN={...HR,lang:'en',url:'/aktual/analize/en-abc012345dea/',title:'English original'}
const SR={...HR,country:'srbija',lang:'sr',url:'/aktual/vijesti/sr-abc012345deb/',title:'Srpska objava'}
const ENsr={...SR,lang:'en',url:'/aktual/analize/en-abc012345dec/',title:'Serbia in English'}
const rows=[HR,EN,SR,ENsr,HR,{...HR,url:'https://example.com/',title:'External'},{...HR,url:'/aktual/vijesti/future-abc012345dcc/',date:'2027-01-03T08:00:00Z',title:'Future'}]
test('Language and country filter, URL whitelist, no duplicates, escaping, non-future order',()=>{
 const hr=editionFeed('hrvatska','local',rows,catalog,now)
 assert(hr.includes('<language>hr</language>'));assert.equal(hr.match(/<item>/g).length,1)
 assert(hr.includes('Naslov &amp; ABC &lt; 5'));assert(!hr.includes('English original'));assert(!hr.includes('Srpska objava'));assert(!hr.includes('External'));assert(!hr.includes('Future'))
 const en=editionFeed('hrvatska','en',rows,catalog,now)
 assert(en.includes('<language>en</language>'));assert(en.includes('English original'));assert(!en.includes('Naslov'))
 const sr=editionFeed('srbija','local',rows,catalog,now)
 assert(sr.includes('Srpska objava'));assert(!sr.includes('English original'));assert(!sr.includes('Serbia in English'))
 const enSr=editionFeed('srbija','en',rows,catalog,now)
 assert(enSr.includes('Serbia in English'));assert(!enSr.includes('Srpska objava'));assert(enSr.includes('country=srbija&amp;lang=en'))
})
test('All 201 catalog local and English feed endpoints have valid scope, even empty',()=>{
 assert.equal(Object.keys(catalog).length,201)
 for(const [country,edition] of Object.entries(catalog))for(const mode of ['local','en']){
  const xml=editionFeed(country,mode,[],catalog,now)
  assert(xml.includes('<language>'+(mode==='local'?edition.lang:'en')+'</language>'));assert(xml.includes('/aktual/api/rss/'+encodeURIComponent(country)+(mode==='en'?'?lang=en':'')+'"'));assert(!xml.includes('<item>'))
 }
 assert.equal(editionFeed('unknown','local',rows,catalog,now),null)
 assert.equal(editionFeed('__proto__','local',rows,catalog,now),null)
 assert.equal(editionFeed('hrvatska','xx',rows,catalog,now),null)
})
test('All supported article categories in correct local and EN scope for each edition',()=>{
 const types=['vijesti','komentari','analize','intervjui','kolumne','priopcenja','objave']
 for(const [country,edition] of Object.entries(catalog))for(const mode of ['local','en']){
  const lang=mode==='local'?edition.lang:'en'
  const articles=types.map((route,i)=>({...HR,country,lang,url:'/aktual/'+route+'/story-'+i+'-abc012345def/',title:'Article '+route}))
  const xml=editionFeed(country,mode,articles,catalog,now)
  assert.equal((xml.match(/<item>/g)||[]).length,types.length,country+' '+mode)
  for(const a of articles)assert(xml.includes('https://gnk-asg.hr'+a.url),a.url)
 }
})
test('Max 50 newest public rows after deduplication, malformed and future dates discarded',()=>{
 const entries=Array.from({length:60},(_,i)=>({...SR,url:'/aktual/analize/a-'+i.toString(16).padStart(12,'0')+'/',date:new Date(now-i*1000).toISOString(),title:'T'+i}))
 const xml=editionFeed('srbija','local',[...entries.reverse(),entries[0],{...SR,date:'bad'},{...SR,date:'2027-01-01T00:00:00Z'}],catalog,now)
 assert.equal((xml.match(/<item>/g)||[]).length,50);assert(xml.includes('<title>T0</title>'));assert(!xml.includes('<title>T50</title>'));assert(xml.indexOf('<title>T0</title>')<xml.indexOf('<title>T49</title>'))
})
const shell=(locale='sr')=>'<html lang="hr"><head><meta property="og:locale" content="'+locale+'"/><link type="application/rss+xml" href="https://gnk-asg.hr/aktual/api/rss/central"/><link rel="canonical" href="https://gnk-asg.hr/aktual/?country=srbija"/></head><body><a href="/aktual/api/rss/central" target="_blank" rel="noopener noreferrer">📰 RSS feed</a><script src="/aktual/_next/static/chunks/'+oldRssChunk+'"></script></body></html>'
test('SSR local lang corrected only when metadata agrees with known country; English filter not relabelled',()=>{
 assert.equal(localEditionLang(shell(),'srbija','local',catalog),'sr')
 assert.equal(localEditionLang(shell('srp'),'crna-gora','local',catalog),'sr')
 assert.equal(localEditionLang(shell('fr'),'sejceli','local',catalog),null)
 assert.equal(localEditionLang(shell(),'srbija','en',catalog),null)
 assert.equal(localEditionLang(shell(),'srbija','xxx',catalog),null)
 assert.equal(localEditionLang(shell(),'__proto__','local',catalog),null)
 assert.equal(localEditionLang('<html lang="hr">','srbija','local',catalog),null)
 const local=patchEditionPage(shell(),'srbija','local',catalog)
 assert(local.includes('<html lang="sr">'));assert(local.includes('href="/aktual/api/rss/srbija">📰 RSS izdanja'));assert(local.includes('href="https://gnk-asg.hr/aktual/api/rss/srbija"'));assert(local.includes('rel="canonical" href="https://gnk-asg.hr/aktual/?country=srbija"'));assert(local.includes(rssChunk));assert(!local.includes(oldRssChunk))
 const en=patchEditionPage(shell(),'srbija','en',catalog)
 assert(en.includes('<html lang="hr">'));assert(en.includes('href="/aktual/api/rss/srbija?lang=en">📰 Edition RSS'));assert(en.includes('rel="canonical" href="https://gnk-asg.hr/aktual/?country=srbija"'))
 const root=patchEditionPage(shell(),null,'local',catalog);assert(root.includes('href="https://gnk-asg.hr/aktual/api/rss/central"'));assert(root.includes('<html lang="hr">'))
})
test('Exact client link substituted once; unrelated client or source drift rejected',()=>{
 const chunk=readFileSync(new URL('./assets/_next/static/chunks/'+oldRssChunk,import.meta.url),'utf8')
 const output=patchRssClient(chunk)
 assert(output);assert(output.includes('href:i?"/aktual/api/rss/"+encodeURIComponent(i)+(E?"?lang=en":"")'));assert.notEqual(chunk,output)
 assert.equal(patchRssClient('unrelated'),null);assert.equal(patchRssClient(chunk+chunk),null)
})

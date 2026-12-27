import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {editionFeed, attachEditionRss} from './edition-rss.mjs'
const catalog=JSON.parse(readFileSync(new URL('./assets/izdanja.json',import.meta.url)))
const date='2026-12-20T08:00:00Z',now=Date.parse('2026-12-21T11:30:00Z')
const Hr={country:'hrvatska',lang:'hr',url:'/aktual/vijesti/hr-abc012345def/',date,title:'Naslov & ABC < 5'}
const En={...Hr,lang:'en',url:'/aktual/analize/en-abc012345dea/',title:'English original'}
const Sr={...Hr,country:'srbija',lang:'sr',url:'/aktual/vijesti/sr-abc012345deb/',title:'Srpska objava'}
const rows=[Hr,En,Sr,Hr,{...Hr,url:'https://example.com/',title:'External'},{...Hr,url:'/aktual/vijesti/future-abc012345dcc/',date:'2027-01-03T08:00:00Z',title:'Future'}]
test('Each country and language gets only its own current published canonical articles',()=>{
 const hr=editionFeed('hrvatska','local',rows,catalog,now)
 assert(hr.includes('<language>hr</language>'));assert.equal(hr.match(/<item>/g).length,1)
 assert(hr.includes('Naslov &amp; ABC &lt; 5'));assert(!hr.includes('English original'));assert(!hr.includes('Srpska objava'));assert(!hr.includes('External'));assert(!hr.includes('Future'))
 const en=editionFeed('hrvatska','en',rows,catalog,now)
 assert(en.includes('<language>en</language>'));assert(en.includes('English original'));assert(!en.includes('Naslov'))
 const sr=editionFeed('srbija','local',rows,catalog,now)
 assert(sr.includes('Srpska objava'));assert(!sr.includes('English original'))
})
test('All catalog feeds are available without borrowing another edition, including empty feeds',()=>{
 assert.equal(Object.keys(catalog).length,201)
 for(const [country,edition] of Object.entries(catalog)){
  const xml=editionFeed(country,'local',[],catalog,now)
  assert(xml.includes('<language>'+edition.lang+'</language>'));assert(xml.includes('/aktual/api/rss/'+encodeURIComponent(country)+'"'));assert(!xml.includes('<item>'))
 }
 assert.equal(editionFeed('unknown','local',rows,catalog,now),null)
 assert.equal(editionFeed('hrvatska','xx',rows,catalog,now),null)
})
test('Server markup and backlink show the correct RSS variant',()=>{
 const html='<link type="application/rss+xml" href="https://gnk-asg.hr/aktual/api/rss/central"><a href="/aktual/api/rss/central" target="_blank" rel="noopener noreferrer">📰 RSS feed</a>'
 const local=attachEditionRss(html,'srbija',false)
 assert(local.includes('href="/aktual/api/rss/srbija">📰 RSS izdanja'))
 assert(local.includes('href="https://gnk-asg.hr/aktual/api/rss/srbija"'))
 assert(attachEditionRss(html,'srbija',true).includes('href="/aktual/api/rss/srbija?lang=en">📰 Edition RSS'))
})

test('All supported published article types, including interviews, enter the matching RSS edition',()=>{
 const types=['vijesti','komentari','analize','intervjui','kolumne','priopcenja']
 for(const [country,edition] of Object.entries(catalog)){
  for(const mode of ['local','en']){
   const lang=mode==='local'?edition.lang:'en'
   const articles=types.map((route,i)=>({...Hr,country,lang,url:'/aktual/'+route+'/story-'+i+'-abc012345def/',title:'Article '+route}))
   const xml=editionFeed(country,mode,articles,catalog,now)
   assert.equal((xml.match(/<item>/g)||[]).length,types.length,country+' '+mode)
   for(const a of articles)assert(xml.includes('https://gnk-asg.hr'+a.url),a.url)
  }
 }
})

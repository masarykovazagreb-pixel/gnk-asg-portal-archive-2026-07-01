import test from 'node:test'
import assert from 'node:assert/strict'
import {cityLinks,cityNav,renderBanjaLuka,banjaLukaRoute,localSourceListing,fetchCitySources} from './city-editions.mjs'
const pages=JSON.parse(process.env.CITY_PAGES||'{"\/aktual\/?city=sarajevo":"/pages/242.html","\/aktual\/?city=zagreb":"/pages/238.html","\/aktual\/kanal/sarajevo":"/pages/22.html","\/aktual\/kanal/tokyo":"/pages/35.html","\/aktual\/?country=bih":"/pages/39.html"}')
const rs='/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/'
const row={url:rs,front:true,portal:'Aktual Media',country:'bih',lang:'bs',type:'Analiza',title:'RS turizam <test>',date:'2026-12-28T10:23:15Z',images:[{path:'/aktual/slike/'+'a'.repeat(64)+'-0.webp'}]}
const now=Date.parse('2026-12-29T09:00:00Z')
test('city links use existing query / channel routes once per city',()=>{
 const links=cityLinks(pages)
 assert.equal(links.filter(x=>x.key==='sarajevo').length,1)
 assert.equal(links.find(x=>x.key==='sarajevo').href,'/aktual/?city=sarajevo')
 assert.equal(links.find(x=>x.key==='banja-luka').href,banjaLukaRoute)
 assert.equal(links.find(x=>x.key==='tokyo').href,'/aktual/kanal/tokyo')
 assert.ok(!links.some(x=>x.href.includes('?country=')))
})
test('nav marks only exact city active, including equivalent channel route',()=>{
 assert.equal((cityNav(pages,banjaLukaRoute).match(/aria-current="page"/g)||[]).length,1)
 assert.match(cityNav(pages,banjaLukaRoute),/<a href="\/aktual\/\?city=banja-luka" aria-current="page">Banja Luka<\/a>/)
 assert.match(cityNav(pages,'/aktual/kanal/sarajevo'),/<a href="\/aktual\/\?city=sarajevo" aria-current="page">Sarajevo<\/a>/)
 assert.ok(!cityNav(pages,'/aktual/?country=bih').includes('aria-current'))
})
test('local empty city list and regional labeled, duplicate / nonowned / future excluded',async()=>{
 const rows=[row,{...row},{...row,url:'https://example.test/x',title:'EXTERNAL'},{...row,url:'/aktual/analize/banja-luka-budzet-1e5674235b24/',title:'BUDGET'},{...row,url:'/aktual/analize/robna-razmjena-republike-srpske-dosegla-6-45-milijardi-eura-uvoz-raste-b-1bec15458642/',date:'2027-01-01',title:'FUTURE'},{...row,url:'/aktual/analize/instant-placanja-u-bih-345-896-transakcija-u-novembru-ali-hoce-li-firme-820759dd7ded/',portal:'Other',title:'OTHER'}]
 const r=renderBanjaLuka(rows,pages,{'x-source':'baseline'},now)
 const html=await r.text()
 assert.equal(r.status,200);assert.equal(r.headers.get('x-source'),'baseline')
 assert.match(html,/<html lang="bs">/);assert.match(html,/<h1>Banja Luka<\/h1>/)
 assert.match(html,/<link rel="canonical" href="https:\/\/gnk-asg.hr\/aktual\/\?city=banja-luka">/)
 assert.match(html,/<meta name="robots" content="noindex,follow">/)
 assert.match(html,/<link rel="stylesheet" href="\/aktual\/desk-v3.css">/)
 assert.match(html,/Trenutno nema potvrđenih vlastitih gradskih priloga/)
 assert.match(html,/podaci se ne odnose posebno na Banju Luku/)
 assert.equal((html.match(/RS turizam &lt;test&gt;/g)||[]).length,1)
 assert.doesNotMatch(html,/EXTERNAL|BUDGET|FUTURE|OTHER|<test>/)
})
test('no rows are not misrepresented as fresh local news',async()=>{
 const html=await renderBanjaLuka([],pages,{},now).text()
 assert.match(html,/Nema dostupnih potvrđenih regionalnih priloga/)
 assert.match(html,/Otvori izdanje BiH/)
})

const sourceId='https://www.akta.ba/rss'
const sourceRow={country:'bih',city:'banja-luka',cityScope:'national',image:null,sourceId,sourceName:'FAKE SOURCE NAME',sourceUrl:'https://www.akta.ba',language:'bs',category:'biznis',link:'https://www.akta.ba/razvoj/primjer/123',date:'2026-12-29T08:30:00Z',title:'PRIVATE TITLE',body:'PRIVATE BODY',internal:'PRIVATE TOKEN'}
const packet=(items=[sourceRow])=>({country:'bih',sourcesOk:1,lastRun:now-120000,lastSuccess:now-120000,stats:[{language:'bs',ok:true,skipped:false,lastSuccess:now-120000}],items})
test('unavailable, stale, unscoped, and unreviewed sources cannot produce public links',()=>{
 assert.equal(localSourceListing(null,now).status,'unavailable')
 assert.equal(localSourceListing({...packet(),sourcesOk:0},now,[sourceId]).status,'unavailable')
 assert.equal(localSourceListing({...packet(),lastRun:now-700000},now,[sourceId]).status,'stale')
 assert.equal(localSourceListing(packet([{...sourceRow,city:null}]),now,[sourceId]).status,'unavailable-local')
 assert.equal(localSourceListing(packet(),now).status,'review-pending')
 assert.equal(localSourceListing(packet(),now).items.length,0)
})
test('reviewed neutral scoped source returns only the static publisher label, HTTPS URL and date',()=>{
 const listing=localSourceListing(packet([sourceRow,{...sourceRow}]),now,[sourceId])
 assert.deepEqual(listing,{status:'available',items:[{href:sourceRow.link,source:'Akta',date:'2026-12-29'}]})
})
test('reject invalid, unreviewed, stale, out-of-scope, political, nonneutral or private link fields',()=>{
 const rejected=[
  {...sourceRow,link:'https://evil.example/123'}, {...sourceRow,link:'http://www.akta.ba/123'}, {...sourceRow,link:'https://user:pw@www.akta.ba/123'},
  {...sourceRow,link:'https://www.akta.ba/123?email=someone@example.test'}, {...sourceRow,link:'https://www.akta.ba/123?token=SECRET'},
  {...sourceRow,link:'https://www.akta.ba/123#SECRET'}, {...sourceRow,link:'https://www.akta.ba:1234/123'}, {...sourceRow,link:'https://www.akta.ba/%40private'},
  {...sourceRow,sourceUrl:'https://fake.example'}, {...sourceRow,sourceId:'https://not-reviewed.example/rss'}, {...sourceRow,cityScope:'official-city'},
  {...sourceRow,category:'politika'}, {...sourceRow,category:'vijesti'}, {...sourceRow,image:'/bad-image.jpg'}, {...sourceRow,date:'2026-12-01T10:00:00Z'},
  {...sourceRow,date:'2027-01-08T10:00:00Z'}, {...sourceRow,language:'en'}, {...sourceRow,country:'hrvatska'}
 ]
 assert.equal(localSourceListing(packet(rejected),now,[sourceId]).items.length,0)
 assert.equal(localSourceListing({...packet(),stats:[{language:'bs',ok:true,skipped:true,lastSuccess:now}]},now,[sourceId]).items.length,0)
 assert.equal(localSourceListing({...packet(),stats:[{language:'bs',ok:false,lastSuccess:now}]},now,[sourceId]).items.length,0)
})
test('source status visibly separate from own city and regional stories; directory links present without claiming live',async()=>{
 const pending=await renderBanjaLuka([row],pages,{},now,packet()).text()
 assert.match(pending,/Lokalni izvori · Banja Luka/)
 assert.match(pending,/Lokalne poveznice čekaju potvrdu opsega i prava izvora/)
 assert.match(pending,/https:\/\/www.banjaluka.rs.ba\//)
 assert.match(pending,/https:\/\/www.cbbh.ba\//)
 assert.match(pending,/ne potvrda aktivnog gradskog RSS uvoza/)
 assert.doesNotMatch(pending,/PRIVATE TITLE|PRIVATE BODY|PRIVATE TOKEN|FAKE SOURCE NAME|\/razvoj\/primjer\/123/)
 const displayed=await renderBanjaLuka([row],pages,{},now,packet(),[sourceId]).text()
 assert.match(displayed,/https:\/\/www.akta.ba\/razvoj\/primjer\/123/)
 assert.match(displayed,/Akta · otvori izvor/)
 assert.doesNotMatch(displayed,/PRIVATE TITLE|PRIVATE BODY|PRIVATE TOKEN|FAKE SOURCE NAME/)
})
test('same-host authorized binding; error or wrong country returns no data',async()=>{
 let url
 const data=await fetchCitySources({fetch:async u=>{url=u;return Response.json(packet())}})
 assert.equal(url,'https://gnk-asg.hr/aktual/api/sync/news/bih')
 assert.equal(data.country,'bih')
 assert.equal(await fetchCitySources(undefined),null)
 assert.equal(await fetchCitySources({fetch:async()=>new Response(null,{status:503})}),null)
 assert.equal(await fetchCitySources({fetch:async()=>Response.json({country:'hrvatska'})}),null)
 assert.equal(await fetchCitySources({fetch:async()=>{throw Error('offline')}}),null)
})

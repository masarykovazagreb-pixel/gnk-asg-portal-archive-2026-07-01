import assert from 'node:assert/strict'
import {parse,merged,refresh,sourceDate,matchesCity} from './feeds.js'
import catalog from './catalog.json' with {type:'json'}
const rows=catalog.bih.filter(f=>f.cityScope)
const originalCitySources=[
  {
    "name": "Grad Banja Luka",
    "url": "https://www.banjaluka.rs.ba/feed/",
    "language": "sr",
    "category": "grad",
    "linkOnly": true,
    "cityScope": "official-city",
    "dateFormat": "wp-cyrillic"
  },
  {
    "name": "Glas Srpske",
    "url": "https://www.glassrpske.com/lat/rss/najnovije",
    "language": "sr",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "regional"
  },
  {
    "name": "RTRS",
    "url": "https://www.rtrs.tv/vijesti/rss.php",
    "language": "sr",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "regional"
  },
  {
    "name": "Srpskainfo",
    "url": "https://srpskainfo.com/category-feed/sve-vijesti/",
    "language": "bs",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "regional",
    "datePrecision": "day"
  },
  {
    "name": "Vijesti.ba",
    "url": "https://www.vijesti.ba/rss/svevijesti",
    "language": "bs",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "national"
  },
  {
    "name": "Akta.ba",
    "url": "https://www.akta.ba/rss",
    "language": "bs",
    "category": "biznis",
    "linkOnly": true,
    "cityScope": "national"
  },
  {
    "name": "Novi.ba",
    "url": "https://novi.ba/rss.xml",
    "language": "bs",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "national"
  },
  {
    "name": "Centralna banka BiH",
    "url": "https://www.cbbh.ba/Feed/Rss/",
    "language": "bs",
    "category": "biznis",
    "linkOnly": true,
    "cityScope": "national",
    "dateFormat": "cbbh-local",
    "datePrecision": "day",
    "httpsUpgrade": true
  },
  {
    "name": "BL Portal",
    "url": "https://www.bl-portal.com/feed/",
    "language": "bs",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "city-publisher"
  },
  {
    "name": "Banjaluka.net",
    "url": "https://banjaluka.net/feed/",
    "language": "bs",
    "category": "vijesti",
    "linkOnly": true,
    "cityScope": "city-publisher"
  }
]
const newPrimarySources=[
  {
    "name": "Vodovod Banja Luka",
    "url": "https://vodovod-bl.com/feed/",
    "language": "bs",
    "category": "grad",
    "cityScope": "official-city",
    "linkOnly": true
  },
  {
    "name": "Eko Toplane",
    "url": "https://ekotoplanebanjaluka.com/feed/",
    "language": "sr",
    "category": "grad",
    "cityScope": "official-city",
    "linkOnly": true
  },
  {
    "name": "Područna komora Banja Luka",
    "url": "https://bl.komorars.ba/feed/",
    "language": "sr",
    "category": "biznis",
    "cityScope": "city-publisher",
    "linkOnly": true
  },
  {
    "name": "Privredna komora RS",
    "url": "https://komorars.ba/feed/",
    "language": "bs",
    "category": "biznis",
    "cityScope": "regional",
    "linkOnly": true
  },
  {
    "name": "Razvojna agencija RS",
    "url": "https://www.rars-msp.org/feed/",
    "language": "sr",
    "category": "biznis",
    "cityScope": "regional",
    "linkOnly": true
  },
  {
    "name": "UINO BiH",
    "url": "https://www.uino.gov.ba/portal/bs/feed/",
    "language": "bs",
    "category": "biznis",
    "cityScope": "national",
    "linkOnly": true
  },
  {
    "name": "Banjalučka berza",
    "url": "https://www.blberza.com/Pages/NewsRss.aspx?Channel=&LangId=1",
    "language": "sr",
    "category": "biznis",
    "cityScope": "regional",
    "linkOnly": true
  },
  {
    "name": "RZS RS",
    "url": "https://www2.rzs.rs.ba/feeds/rss/sr-Latn/",
    "language": "sr",
    "category": "biznis",
    "cityScope": "regional",
    "linkOnly": true
  },
  {
    "name": "Elektrokrajina",
    "url": "https://www.elektrokrajina.com/feed/?lang=bs",
    "language": "bs",
    "category": "grad",
    "cityScope": "regional",
    "linkOnly": true
  }
]
assert.deepEqual(rows,[...originalCitySources,...newPrimarySources])
assert.equal(catalog.bih.length,33)
assert.equal(newPrimarySources.length,9)
assert.equal(new Set(catalog.bih.map(f=>f.url)).size,catalog.bih.length)
assert(rows.every(f=>f.linkOnly))
assert.equal(Object.keys(catalog).length,201)
const byName=name=>rows.find(f=>f.name===name)
const now=Date.parse('2026-12-29T10:00:00Z')
const city=byName('Grad Banja Luka'),bank=byName('Centralna banka BiH'),akta=byName('Akta.ba')
assert.equal(sourceDate('Туе, 29 Дец 2026 08:49:56 +0000',city),Date.parse('2026-12-29T08:49:56Z'))
assert.equal(sourceDate('Мон, 28 Дец 2026 19:39:29 +0000',city),Date.parse('2026-12-28T19:39:29Z'))
assert.equal(sourceDate('23.12.2026 00:00:00',bank),Date.parse('2026-12-22T23:00:00Z'))
assert.equal(sourceDate('23.06.2026 00:00:00',bank),Date.parse('2026-06-22T22:00:00Z'))
assert(Number.isNaN(sourceDate('32.12.2026 00:00:00',bank)))
for(const title of ['Banja Luka: test','Banjalučani','Бања Лука','бањалучки'])assert(matchesCity(title,'regional'))
assert(!matchesCity('Vijest iz Sarajeva','regional'))
const rss=(url,title,date)=>'<rss><channel><item><title>'+title+'</title><link>'+url+'</link><pubDate>'+date+'</pubDate><description><![CDATA[<img src="https://example.test/rights.jpg"> Do not copy.]]></description></item></channel></rss>'
const origin=new URL(akta.url).origin
const body=rss(origin+'/test','Banja Luka: test','Tue, 29 Dec 2026 08:00:00 +0000')
const bytes=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(body,'utf16le')])
const ok=await refresh(akta,{},now,15,()=>new Response(bytes,{headers:{'content-type':'application/rss+xml; charset=utf-16'}}))
assert(ok.ok)
assert.equal(ok.items[0].image,null)
const final=merged({country:'bih',feeds:[ok,ok,{...ok,items:[{...ok.items[0],link:'https://else.test/'}]}]})
assert.equal(final.length,1);assert.equal(final[0].city,'banja-luka')
assert.equal(final[0].sourceName,'Akta.ba');assert.equal(final[0].sourceUrl,origin)
assert(!('description'in final[0]));assert.equal(final[0].image,null)
const off=await refresh(akta,{},now,15,()=>new Response(rss('https://else.test/','Test','Tue, 29 Dec 2026 08:00:00 +0000')))
assert(!off.ok)
const official=await refresh(city,{},now,15,()=>new Response(rss(new URL(city.url).origin+'/test','Саопштење','Туе, 29 Дец 2026 08:49:56 +0000')))
assert(official.ok);assert.equal(merged({country:'bih',feeds:[official]})[0].city,'banja-luka')
console.log('PASS 19 exact link-only feeds (10 prior + 9 primary); exact host, no body/images, Cyrillic timestamp, Sarajevo date-only DST, UTF-16, city matching, and dedup.')
const bankOrigin=new URL(bank.url).origin
const bankFeed=rss(bankOrigin.replace('https:','http:')+'/Press/ShowNews/1','Test','23.12.2026 00:00:00')
const b=await refresh(bank,{},now,15,()=>new Response(bankFeed))
assert(b.ok);assert.equal(b.items[0].link,bankOrigin+'/Press/ShowNews/1')
assert.equal(merged({country:'bih',feeds:[b]})[0].datePrecision,'day')
const bbad=await refresh(bank,{},now,15,()=>new Response(rss('http://else.test/','Test','23.12.2026 00:00:00')))
assert(!bbad.ok)
console.log('PASS source-scoped verified HTTPS upgrade with off-host rejection')

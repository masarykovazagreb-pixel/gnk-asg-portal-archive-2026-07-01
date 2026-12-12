import {parse,merged,refresh,pool} from './feeds.js'
import assert from 'node:assert/strict'
import catalog from './catalog.json' with {type:'json'}
assert.equal(Object.keys(catalog).length,201)
const now=Date.now(),date=new Date(now).toISOString()
const atom='<feed><entry><link href="https://test.invalid/a"/><title>Title</title><published>'+date+'</published></entry></feed>'
const rss='<rss><channel><item><title><![CDATA[Title]]></title><link>https://test.invalid/a?utm_source=x</link><pubDate>'+date+'</pubDate></item></channel></rss>'
for(const feed of [rss,atom])assert.equal(parse(feed,now)[0].link,'https://test.invalid/a')
const c={url:'https://test.invalid/feed'}
const a=await refresh(c,{},now,2,()=>new Response(atom,{headers:{etag:'a','last-modified':'some'}}))
assert(a.ok)
const b=await refresh(c,a,now+300000,2,(_,opts)=>{
 assert.equal(opts.headers['If-None-Match'],'a')
 assert.equal(opts.headers['If-Modified-Since'],'some')
 return new Response(null,{status:304})
})
assert(b.ok)
const failed=await refresh(c,b,now+600000,2,()=>new Response(null,{status:429,headers:{'retry-after':'1200'}}))
assert(!failed.ok&&failed.next===now+1800000&&failed.lastSuccess===b.lastSuccess)
assert((await refresh(c,failed,now+800000)).skipped)
assert.equal(merged({feeds:[a,b,failed]}).length,1)
assert.throws(()=>parse('<rss>error',now))
let n=0,max=0
await pool([1,2,3,4],2,async()=>{max=Math.max(max,++n);await new Promise(r=>setTimeout(r,5));--n})
assert.equal(max,2)
console.log('PASS RSS Atom validators backoff deduplication last-good concurrency')
import {tags} from './topics.js'
for(const [title,topic]of [['Tjedan glazbe','glazba'],['Kućni ljubimci','ljubimci'],['Fútbol','sport'],['Election','politika'],['音楽','glazba']])assert(tags({title}).includes(topic))
for(const slug of ['tunis','nauru','svazilend','tuvalu','sirija','istocni-timor','kazahstan','gvineja','sejceli','butan','eritreja','jordan','kongo-k']){
 assert(catalog[slug].some(f=>new URL(f.url).protocol==='https:'&&!f.url.includes('news.google.com')))
}
assert(catalog.hrvatska.some(s=>s.category==='ljubimci'))
assert(catalog.hrvatska.length<=48)

const radio=catalog.gvatemala.find(s=>s.name==='Radio TGW Guatemala')
assert(radio.linkOnly&&radio.language==='es')
const radioStory={title:'Local bulletin',link:'https://radiotgw.gob.gt/bulletin/',date,image:'https://radiotgw.gob.gt/photo.jpg',description:'Do not copy this'}
const feed='<rss><channel><item><title>Local bulletin</title><link>'+radioStory.link+'</link><pubDate>'+date+'</pubDate><enclosure url="'+radioStory.image+'" type="image/jpeg"/></item></channel></rss>'
const linkOnly=await refresh(radio,{},now,2,()=>new Response(feed))
assert(linkOnly.ok&&linkOnly.items.length===1&&linkOnly.items[0].image===null)
const staleCache=merged({country:'gvatemala',feeds:[{...radio,items:[radioStory,{...radioStory,title:'Wrong host',link:'https://else.invalid/a'}]}]})
assert(staleCache.length===1&&staleCache[0].link===radioStory.link&&staleCache[0].image===null&&!('description' in staleCache[0]))
console.log('PASS Radio TGW: only attributed links, no images or article text')

const bank=catalog.uzbekistan[0]
assert(bank.linkOnly&&bank.language==='uz'&&bank.url==='https://cbu.uz/uz/press_center/releases/rss/')
const bankXml='<rss xmlns="http://backend.userland.com/rss2"><channel><item><title>Press release</title><link>https://cbu.uz/uz/press_center/releases/1/</link><pubDate>'+date+'</pubDate><description><![CDATA[<img src="https://cbu.uz/illustration.jpg">]]></description></item></channel></rss>'
const bankResult=await refresh(bank,{},now,2,()=>new Response(bankXml))
assert(bankResult.ok&&bankResult.items.length===1&&bankResult.items[0].image===null)
assert(catalog.gvatemala.some(f=>f.name==='Radio TGW Guatemala'&&f.linkOnly))
console.log('PASS Central Bank: namespaced RSS and old TGW configuration preserved')

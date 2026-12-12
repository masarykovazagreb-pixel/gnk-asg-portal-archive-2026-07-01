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

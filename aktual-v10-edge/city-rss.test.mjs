import test from 'node:test'
import assert from 'node:assert/strict'
import {cityRssPath,cityRssResponse} from './city-rss.mjs'
const now=Date.parse('2026-12-29T10:00:00Z')
const sourceId='https://www.akta.ba/rss'
const row={country:'bih',city:'banja-luka',cityScope:'national',image:null,sourceId,sourceName:'forged publisher',sourceUrl:'https://www.akta.ba',language:'bs',category:'biznis',link:'https://www.akta.ba/razvoj/123?id=123&lang=bs',date:'2026-12-29T09:30:00Z',title:'DO NOT COPY HEADLINE',body:'DO NOT COPY BODY'}
const packet=(items=[row])=>({country:'bih',sourcesOk:1,lastRun:now-120000,lastSuccess:now-120000,stats:[{language:'bs',ok:true,skipped:false,lastSuccess:now-120000}],items})
const binding=data=>({fetch:async(url)=>{assert.equal(url,'https://gnk-asg.hr/aktual/api/sync/news/bih');return Response.json(data)}})
test('default rights-review hold produces empty link-only RSS and explicit 503',async()=>{
 const r=await cityRssResponse(binding(packet()),{'x-source':'baseline'},now)
 const xml=await r.text()
 assert.equal(r.status,503);assert.equal(r.headers.get('x-aktual-city-feed-status'),'review-pending')
 assert.equal(r.headers.get('retry-after'),'120');assert.equal(r.headers.get('cache-control'),'no-store')
 assert.equal(r.headers.get('x-source'),'baseline');assert.match(r.headers.get('content-type'),/rss\+xml/)
 assert.match(xml,/čekaju potvrdu opsega i prava izvora/)
 assert.match(xml,new RegExp(cityRssPath))
 assert.doesNotMatch(xml,/<item>|DO NOT COPY|forged publisher|\/razvoj\/123/)
})
test('reviewed neutral scoped source returns RSS metadata only, deduplicated and escaped',async()=>{
 const r=await cityRssResponse(binding(packet([row,row])),{},now,[sourceId])
 const xml=await r.text()
 assert.equal(r.status,200);assert.equal(r.headers.get('x-aktual-city-feed-status'),'available')
 assert.equal(r.headers.get('retry-after'),null)
 assert.equal((xml.match(/<item>/g)||[]).length,1)
 assert.match(xml,/<title>Akta · izvorna poveznica<\/title>/)
 assert.match(xml,/id=123&amp;lang=bs/)
 assert.match(xml,/<dc:date>2026-12-29<\/dc:date>/)
 assert.match(xml,/<source url="https:\/\/www.akta.ba">Akta<\/source>/)
 assert.doesNotMatch(xml,/DO NOT COPY|forged publisher|<pubDate>|<enclosure>|<image>/)
})
test('both timestamps and positive source health are required; unavailable sources stay 503',async()=>{
 for(const data of [{...packet(),lastRun:now-600001},{...packet(),lastSuccess:now-600001},{...packet(),sourcesOk:0},packet([{...row,city:null}]),packet([{...row,link:'https://evil.test/123'}]),packet([{...row,link:'https://www.akta.ba/123?token=private'}]),packet([{...row,category:'politika'}]),packet([{...row,image:'https://example.test/rights.jpg'}])]){
  const r=await cityRssResponse(binding(data),{},now,[sourceId])
  assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/<item>|private|rights.jpg/)
 }
})
test('offline binding and wrong-country upstream return no stale copy',async()=>{
 for(const sync of [null,{fetch:async()=>new Response(null,{status:503})},{fetch:async()=>{throw Error('offline')}},binding({...packet(),country:'hrvatska'})]){
  const r=await cityRssResponse(sync,{},now,[sourceId])
  assert.equal(r.status,503);assert.equal(r.headers.get('x-aktual-city-feed-status'),'unavailable');assert.doesNotMatch(await r.text(),/<item>/)
 }
})

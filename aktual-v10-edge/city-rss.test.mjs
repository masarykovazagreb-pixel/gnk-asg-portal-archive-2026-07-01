import assert from 'node:assert/strict'
import {cityItems,readCityItems,citySourcesHtml,cityRss} from './city-rss.mjs'
const now=Date.parse('2026-12-29T10:00:00Z')
const item={country:'bih',city:'banja-luka',title:'Banja Luka & okolica <test>',link:'https://example.org/a?x=1&y=2',sourceUrl:'https://example.org',sourceName:'Izvor & grad',date:'2026-12-29T09:00:00Z'}
const data={country:'bih',lastRun:now,items:[item,item,{...item,city:null},{...item,link:'https://evil.test/a'},{...item,date:'2026-12-10T00:00:00Z'},{...item,link:'javascript:alert(1)'}]}
const items=cityItems(data,now)
assert.equal(items.length,1)
assert.equal(cityItems({...data,lastRun:now-600001},now).length,0)
assert.equal(cityItems({...data,lastRun:now+60001},now).length,0)
assert.equal(cityItems({...data,country:'hrvatska'},now).length,0)
assert.match(citySourcesHtml(items),/&amp; okolica &lt;test&gt;/)
assert.match(cityRss(items),/x=1&amp;y=2/)
assert.equal((await readCityItems({SYNC:{fetch:async()=>new Response(JSON.stringify(data))}},now)).length,1)
assert.deepEqual(await readCityItems({SYNC:{fetch:async()=>{throw Error('offline')}}},now),[])
console.log('PASS city RSS filtering, freshness, source origin, deduplication, escaping and failure handling')

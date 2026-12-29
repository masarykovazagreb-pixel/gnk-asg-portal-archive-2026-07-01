// Read-only release smoke. Requires an explicit reachable origin; no writes,
// deployment, credentials or automatic fallback to the public site.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const expectedCanonical='https://gnk-asg.hr/aktual/?city=banja-luka'
const cityPath='/aktual/?city=banja-luka',feedPath='/aktual/api/rss/city/banja-luka'
export async function assertCitySmoke(fetcher,{expectedFeedStatus=null,expectedSource=null}={}){
 const get=async path=>{const r=await fetcher(path,{method:'GET',redirect:'manual'});assert.equal(r.status,200,path);if(expectedSource)assert.equal(r.headers.get('x-aktual-source'),expectedSource,path);return await r.text()}
 const home=await get('/aktual/')
 assert.match(home,/data-am-city-nav/);assert.match(home,/<a href="\/aktual\/\?city=banja-luka">Banja Luka<\/a>/)
 const city=await get(cityPath)
 assert.match(city,/<h1>Banja Luka<\/h1>/)
 assert.match(city,/<link rel="canonical" href="https:\/\/gnk-asg.hr\/aktual\/\?city=banja-luka"/)
 assert.equal((city.match(/<a[^>]+aria-current="page"/g)||[]).length,1)
 assert.match(city,/<a href="\/aktual\/\?city=banja-luka" aria-current="page">Banja Luka<\/a>/)
 assert.match(city,/Lokalni izvori · Banja Luka/)
 assert.match(city,/<a href="\/aktual\/api\/rss\/city\/banja-luka">RSS Banja Luka<\/a>/)
 const sarajevo=await get('/aktual/?city=sarajevo')
 assert.match(sarajevo,/<a href="\/aktual\/\?city=sarajevo" aria-current="page">Sarajevo<\/a>/)
 const feed=await fetcher(feedPath,{method:'GET',redirect:'manual'})
 assert.ok([200,503].includes(feed.status),'feed status '+feed.status)
 if(expectedFeedStatus!==null)assert.equal(feed.status,expectedFeedStatus)
 if(expectedSource)assert.equal(feed.headers.get('x-aktual-source'),expectedSource)
 assert.match(feed.headers.get('content-type'),/application\/rss\+xml/)
 assert.equal(feed.headers.get('cache-control'),'no-store')
 const status=feed.headers.get('x-aktual-city-feed-status'),xml=await feed.text()
 assert.match(xml,/^<\?xml[^>]+\?><rss/);assert.match(xml,/<channel>/);assert.ok(xml.includes('<link>'+expectedCanonical+'</link>'))
 if(feed.status===200){assert.equal(status,'available');assert.match(xml,/<item><title>[^<]+ · izvorna poveznica<\/title>/);assert.doesNotMatch(xml,/<enclosure>|<image>/)}
 else {assert.ok(['review-pending','unavailable','unavailable-local','stale'].includes(status));assert.doesNotMatch(xml,/<item>/);assert.equal(feed.headers.get('retry-after'),'120')}
 const head=await fetcher(feedPath,{method:'HEAD',redirect:'manual'})
 assert.ok([200,503].includes(head.status))
 // Service freshness can change during independent HTTP requests; exact fixture
 // tests still enforce matching statuses. Never assert a stale HEAD is live.
 if(expectedFeedStatus!==null)assert.equal(head.status,expectedFeedStatus)
 assert.equal(await head.text(),'')
 const unknown=await fetcher('/aktual/api/rss/city/unknown',{method:'GET',redirect:'manual'})
 assert.equal(unknown.status,404)
 return {cityStatus:200,canonical:expectedCanonical,sourceFeedStatus:feed.status,sourceFeedState:status,headStatus:head.status,unknownStatus:unknown.status,nav:true,releaseStamp:feed.headers.get('x-aktual-source')}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const arg=process.argv[2];if(!arg)throw Error('Usage: node city-rss.smoke.mjs <explicit-origin> [--expected-feed=200|503] [--expected-source=sha]')
 const origin=new URL(arg)
 if((origin.protocol!=='https:'&&!(origin.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(origin.hostname)))||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw Error('Expected explicit HTTPS origin or local HTTP origin, without credentials or path')
 const status=process.argv.find(x=>x.startsWith('--expected-feed='))?.split('=')[1]
 if(status&&!['200','503'].includes(status))throw Error('Expected feed status 200 or 503')
 const source=process.argv.find(x=>x.startsWith('--expected-source='))?.split('=')[1]||null
 const result=await assertCitySmoke((path,options)=>fetch(new URL(path,origin),{...options,signal:AbortSignal.timeout(10000)}),{expectedFeedStatus:status?Number(status):null,expectedSource:source})
 console.log(JSON.stringify(result))
}

// Offline reconciliation smoke test. All write/seed routes below exist ONLY in
// test wrappers. Native Workerd with real bundled candidate modules; no outbound calls.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import vm from 'node:vm'
import {rssChunk,oldRssChunk} from './edition-rss.mjs'
import {assertCitySmoke} from './city-rss.smoke.mjs'
const root=dirname(fileURLToPath(import.meta.url)),syncRoot=join(root,'../aktual-sync')
const req=createRequire(import.meta.url),dep=process.env.CITY_TEST_DEPS
const dependency=name=>req(dep?join(dep,name):name)
const {build}=dependency('esbuild'),{Miniflare,convertV4MiniflareOptions}=dependency('miniflare')
// Optional test-only bundle override to exercise the reviewed-source success case.
// The production candidate's reviewedCitySourceIds remains empty and fail-closed.
const reviewedFixture=process.env.CITY_RSS_REVIEW_TEST==='1'
const edgeEntry=`import app,{Press as BasePress} from './worker.js';
export class Press extends BasePress{
 seed(rows){for(const row of rows){const detail={...row,body:'Synthetic fixture only',source:[],tags:[],keywords:'',seo:row.title,sources:['https://example.test/fixture']};this.db.exec('INSERT OR REPLACE INTO posts(id,url,headline,digest,at,meta,body,device,hidden) VALUES(?,?,?,?,?,?,?,?,0)',row.id,row.url,row.title,row.id,Date.parse(row.date),JSON.stringify(row),JSON.stringify(detail),'qa')}return true}
}
export default {async fetch(r,env,ctx){
 const p=new URL(r.url).pathname;
 if(r.method==='POST'&&p==='/__qa_press_seed'){return Response.json({ok:await env.PRESS.getByName('desk').seed(await r.json())})}
 if(r.method==='POST'&&['/__qa_sync_seed','/__qa_sync_offline'].includes(p))return env.SYNC.fetch(r)
 return app.fetch(r,env,ctx)
}}`
const syncEntry=`import app,{Edition as BaseEdition} from './worker.js';
export class Edition extends BaseEdition {
 seed(data){this.sql.exec('INSERT OR REPLACE INTO edition(id,payload) VALUES(1,?)',JSON.stringify(data));return true}
}
let offline=false;
export default {async fetch(r,env,ctx){const p=new URL(r.url).pathname;if(r.method==='POST'&&p==='/__qa_sync_seed'){const d=await r.json();return Response.json({ok:await env.EDITIONS.getByName(d.country).seed(d)})}if(r.method==='POST'&&p==='/__qa_sync_offline'){offline=true;return Response.json({ok:true})}if(offline&&p==='/aktual/api/sync/news/bih')return new Response(null,{status:503});return app.fetch(r,env,ctx)}}`
const approvalFixturePlugin={name:'qa-reviewed-source-only',setup(b){b.onLoad({filter:/city-editions\.mjs$/},args=>{const code=readFileSync(args.path,'utf8'),from='export const reviewedCitySourceIds=Object.freeze([])';assert.ok(code.includes(from));return {contents:code.replace(from,"export const reviewedCitySourceIds=Object.freeze(['https://www.akta.ba/rss'])"),loader:'js'}})}}
const buildTest=async(contents,resolveDir)=>(await build({stdin:{contents,resolveDir,sourcefile:'qa-seed.mjs',loader:'js'},bundle:true,format:'esm',platform:'neutral',write:false,mainFields:['module','main'],external:['cloudflare:workers'],plugins:reviewedFixture&&resolveDir===root?[approvalFixturePlugin]:[]})).outputFiles[0].text
const assetNames=['/pages/0.html','/pages/242.html','/pages/39.html','/pages/40.html','/desk-v3.css','/desk-v3.js','/limited-edition-quiz.html','/arhiva.html','/api-rss-central','/sitemap.xml','/_next/static/chunks/'+oldRssChunk,'/izdanja.json']
const assets=Object.fromEntries(assetNames.map(p=>[p,readFileSync(join(root,'assets',p),'utf8')]))
const assetScript='const assets='+JSON.stringify(assets)+';export default {fetch(r){const p=new URL(r.url).pathname;if(!Object.hasOwn(assets,p))return new Response(null,{status:404});return new Response(assets[p],{headers:{"content-type":p.endsWith(".js")?"application/javascript":p.endsWith(".css")?"text/css":"text/html"}})}}'
const edge=await buildTest(edgeEntry,root),sync=await buildTest(syncEntry,syncRoot)
const mf=new Miniflare(convertV4MiniflareOptions({workers:[
 {name:'edge',modules:true,script:edge,compatibilityDate:'2026-07-01',durableObjects:{PRESS:{className:'Press',useSQLite:true}},serviceBindings:{ASSETS:'assets',SYNC:'sync'},outboundService:{name:'deny-network'}},
 {name:'sync',modules:true,script:sync,compatibilityDate:'2026-07-01',durableObjects:{EDITIONS:{className:'Edition',useSQLite:true}},outboundService:{name:'deny-network'}},
 {name:'assets',modules:true,script:assetScript,compatibilityDate:'2026-07-01',outboundService:{name:'deny-network'}},
 {name:'deny-network',modules:true,script:'export default {fetch(){throw Error("unexpected outbound network request")}}',compatibilityDate:'2026-07-01'}]}))
const get=(p,options={})=>mf.dispatchFetch('https://gnk-asg.hr'+p,options)
const post=(p,data)=>get(p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})
const now=Date.now(),date=new Date(now-60000).toISOString()
const rs='/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/'
const row={id:'a'.repeat(64),url:rs,front:true,portal:'Aktual Media',country:'bih',lang:'bs',type:'Analiza',section:'Gospodarstvo',route:'biznis',description:'Synthetic QA description',title:'Synthetic RS tourism QA',date,images:[{path:'/aktual/slike/'+'a'.repeat(64)+'-0.webp',caption:'Synthetic image fixture'}],featured:false,urgent:false,ai:false}
const english={...row,id:'b'.repeat(64),url:'/aktual/analize/synthetic-news-bbbbbbbbbbbb/',lang:'en',title:'Synthetic English QA'}
const catalog=JSON.parse(readFileSync(join(syncRoot,'catalog.json'),'utf8'))
const official=catalog.bih.find(f=>f.cityScope==='official-city'),origin=new URL(official.url).origin
const akta=catalog.bih.find(f=>f.url==='https://www.akta.ba/rss'),aktaOrigin=new URL(akta.url).origin
const syncSeed={country:'bih',slot:Math.floor(now/60000),lastRun:now,lastSuccess:now,feeds:[{...official,ok:true,skipped:false,lastSuccess:now,items:[{title:'Synthetic Banja Luka notice',link:origin+'/synthetic-local-test-a',date,image:'https://example.test/never-copy.webp',description:'PRIVATE BODY TO NEVER COPY'}]},{...akta,ok:true,skipped:false,lastSuccess:now,items:[{title:'Synthetic Banja Luka business headline to never copy',link:aktaOrigin+'/synthetic-city-business-123',date,image:'https://example.test/never-copy.webp',description:'PRIVATE BODY TO NEVER COPY'}]}],sourcesOk:2,history:[[now,2,2]]}
const inspect=async(p)=>{const r=await get(p);assert.equal(r.status,200,p);return await r.text()}
try{
 assert.equal((await post('/__qa_press_seed',[row,english])).status,200)
 assert.equal((await post('/__qa_sync_seed',syncSeed)).status,200)
 const city=await inspect('/aktual/?city=banja-luka')
 assert.match(city,/<h1>Banja Luka<\/h1>/);assert.match(city,/<link rel="canonical" href="https:\/\/gnk-asg.hr\/aktual\/\?city=banja-luka"/)
 assert.match(city,/Synthetic RS tourism QA/);assert.match(city,/RSS Banja Luka/)
 if(reviewedFixture){assert.match(city,/Poveznice iz posljednjeg svježeg ciklusa/);assert.match(city,/synthetic-city-business-123/)}else{assert.match(city,/Lokalne poveznice čekaju potvrdu opsega i prava izvora/);assert.doesNotMatch(city,/synthetic-city-business-123/)}
 assert.match(city,/https:\/\/www.banjaluka.rs.ba\//);assert.match(city,/https:\/\/www.cbbh.ba\//)
 assert.equal((city.match(/<a[^>]+aria-current="page"/g)||[]).length,1)
 assert.doesNotMatch(city,/Synthetic Banja Luka notice|PRIVATE BODY TO NEVER COPY|synthetic-local-test-a|never-copy.webp/)
 const feedPath='/aktual/api/rss/city/banja-luka',expectedFeedStatus=reviewedFixture?200:503
 const feed=await get(feedPath),xml=await feed.text()
 assert.equal(feed.status,expectedFeedStatus);assert.equal(feed.headers.get('x-aktual-city-feed-status'),reviewedFixture?'available':'review-pending')
 assert.match(feed.headers.get('content-type'),/rss\+xml/);assert.match(xml,/RSS|<rss/)
 assert.doesNotMatch(xml,/Synthetic Banja Luka business headline to never copy|Synthetic Banja Luka notice|PRIVATE BODY TO NEVER COPY|never-copy.webp|<enclosure>|<image>/)
 if(reviewedFixture){assert.match(xml,/<item>/);assert.match(xml,/Akta · izvorna poveznica/);assert.match(xml,/synthetic-city-business-123/)}else{assert.doesNotMatch(xml,/<item>|synthetic-city-business-123/);assert.equal(feed.headers.get('retry-after'),'120')}
 const feedHead=await get(feedPath,{method:'HEAD'});assert.equal(feedHead.status,expectedFeedStatus);assert.equal(await feedHead.text(),'')
 assert.equal((await get(feedPath,{method:'POST'})).status,405);assert.equal((await get('/aktual/api/rss/city/sarajevo')).status,404);assert.equal((await get(feedPath+'/')).status,404)
 const smoke=await assertCitySmoke((path,options)=>get(path,options),{expectedFeedStatus,expectedSource:'d055b2b7fe15b4e390c185122217e8814073edc0'})
 console.log('READ-ONLY SMOKE '+JSON.stringify(smoke))
 const head=await get('/aktual/?city=banja-luka',{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'')
 assert.equal((await get('/aktual/?city=unknown')).status,404)
 assert.equal((await get('/aktual/?city=banja-luka',{method:'POST'})).status,405)
 for(const path of ['/aktual/','/aktual/?country=bih','/aktual/?city=sarajevo','/aktual/?country=srbija']){
  const html=await inspect(path)
  assert.match(html,/data-am-city-nav/);assert.match(html,/<a href="\/aktual\/\?city=banja-luka">Banja Luka<\/a>/)
  assert.match(html,/aria-label="Izvori i RSS"/);assert.match(html,/\/aktual\/api\/rss\/central/)
  assert.match(html,new RegExp(rssChunk.replaceAll('.','\\.')))
  if(path.includes('city=sarajevo'))assert.match(html,/<a href="\/aktual\/\?city=sarajevo" aria-current="page">Sarajevo<\/a>/)
  if(path.includes('country=bih'))assert.match(html,/<html[^>]+lang="bs"/)
  if(path.includes('country=srbija'))assert.match(html,/<html[^>]+lang="sr"/)
 }
 const rss=await inspect('/aktual/api/rss/bih');assert.match(rss,/Synthetic RS tourism QA/);assert.doesNotMatch(rss,/Synthetic English QA/)
 const en=await inspect('/aktual/api/rss/bih?lang=en');assert.match(en,/Synthetic English QA/);assert.doesNotMatch(en,/Synthetic RS tourism QA/)
 assert.equal((await get('/aktual/api/rss/unknown')).status,404)
 assert.equal((await get('/aktual/api/rss/bih?lang=wrong')).status,404)
 const central=await inspect('/aktual/api/rss/central');assert.match(central,/Synthetic RS tourism QA/);assert.match(central,/Synthetic QA description/)
 const archive=await inspect('/aktual/arhiva/');assert.match(archive,/Teme i rubrike/);assert.match(archive,/Synthetic RS tourism QA/)
 const chunk=await inspect('/aktual/_next/static/chunks/'+rssChunk);new vm.Script(chunk)
 const quiz=await get('/aktual/limited-edition-quiz/');assert.equal(quiz.status,200);assert.match(quiz.headers.get('x-robots-tag'),/noindex/);assert.match(quiz.headers.get('content-security-policy'),/script-src 'none'/)
 const originalQuiz=readFileSync(join(root,'assets/limited-edition-quiz.html'),'utf8');assert.equal(await quiz.text(),originalQuiz)
 const radio=await get('/aktual/radioaktual/manifest.webmanifest');assert.equal(radio.status,200);assert.equal((await radio.json()).start_url,'/aktual/radioaktual')
 const old=now-20*60*1000;assert.equal((await post('/__qa_sync_seed',{...syncSeed,lastRun:old,lastSuccess:old,history:[[old,1,1]]})).status,200)
 const stale=await inspect('/aktual/?city=banja-luka');assert.match(stale,/Zadnji ciklus nije svjež/);assert.doesNotMatch(stale,/PRIVATE BODY TO NEVER COPY|synthetic-local-test-a/)
 const staleFeed=await get(feedPath);assert.equal(staleFeed.status,503);assert.equal(staleFeed.headers.get('x-aktual-city-feed-status'),'stale');assert.doesNotMatch(await staleFeed.text(),/<item>/)
 assert.equal((await post('/__qa_sync_offline',{})).status,200)
 const offlineFeed=await get(feedPath);assert.equal(offlineFeed.status,503);assert.equal(offlineFeed.headers.get('x-aktual-city-feed-status'),'unavailable');assert.doesNotMatch(await offlineFeed.text(),/<item>/)
 console.log('CITY RSS MODE '+(reviewedFixture?'synthetic reviewed-source (temporary test-bundle override)':'exact default review-hold')+' PASS GET/HEAD, POST405, unknown404, stale/offline503, no copied titles/body/image.')
 console.log('PASS real Workerd: combined actual edge and actual sync/Press modules, exact repository home/BA/SR/Sarajevo/quiz/archive/RSS assets, native HTMLRewriter, city/locale/official navigation, local+EN+central RSS, rewritten client syntax, quiz byte parity/CSP, radio manifest, stale city data; two local SQLite mocks seeded; network denied.')
}finally{await mf.dispose()}

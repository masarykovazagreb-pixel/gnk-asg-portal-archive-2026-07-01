import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
const base='https://gnk-asg.hr/aktual/'
async function get(url,mime){
 const r=await fetch(new URL(url,base),{redirect:'manual',signal:AbortSignal.timeout(30000)})
 console.log('CHECK',url,r.status,r.headers.get('content-type'))
 assert.equal(r.status,200)
 assert.equal(r.headers.get('x-aktual-source'),'d055b2b7fe15b4e390c185122217e8814073edc0')
 assert(r.headers.get('content-type')?.includes(mime))
 return r
}
const html=await (await get('','text/html')).text()
assert(html.includes('rel="canonical" href="'+base+'"'))
const js=Array.from(html.matchAll(/src="(\/aktual\/_next\/[^"]+\.js)"/g),m=>m[1])
assert(js.length)
await Promise.all(js.map(async j=>assert((await (await get(j,'javascript')).text()).length>100)))
const manifest=await (await get('manifest.webmanifest','manifest+json')).json()
assert.equal(manifest.scope,'/aktual/')
assert.equal(manifest.start_url,manifest.scope)
for(const i of manifest.icons)await get(i.src,'image/png')
await get('sw.js','javascript')

const sample=await(await get('api/health','json')).json()
assert.equal(sample.scope,'single-edition-sample')
assert.equal(sample.country,'hrvatska')
assert.equal(sample.networkStatus,'unverified')
assert(['ok','degraded','unknown'].includes(sample.status))
assert(!('db' in sample)&&!('legacyOrigin' in sample))
if(sample.status!=='unknown'){
 assert(Number.isSafeInteger(sample.sourcesOk)&&Number.isSafeInteger(sample.sourcesConfigured)&&sample.sourcesOk<=sample.sourcesConfigured)
 assert.equal(sample.fresh,sample.status==='ok')
}
const sampleHead=await fetch(base+'api/health',{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(6000)})
assert.equal(sampleHead.status,200);assert.equal(await sampleHead.text(),'')
console.log('CHECK V10 bounded live health sample (one edition, network unverified)',sample.status)

const xml=await (await get('sitemap.xml','xml')).text()
const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
assert(urls.length>=292&&urls.every(m=>m[1].startsWith(base)))
assert(urls.every(m=>new URL(m[1]).href===m[1]),"Sitemap must contain encoded URLs")
const data=await(await get('api/news?country=hrvatska&limit=300','application/json')).json()
console.log('CHECK news',data.items?.length)
assert(data.items?.length>0)
await get('api/network-agents','application/json')
await get('?country=hrvatska','text/html')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 await page.goto(base,{waitUntil:'domcontentloaded'})
 await page.waitForSelector('.pl-article-title',{timeout:45000})
 await page.waitForSelector('.pl-article[href^="/aktual/"] .pl-source',{timeout:15000})
 await page.waitForSelector('.am-local time',{timeout:15000})
 assert.equal(await page.locator('.am-strip').count(),1)
 const help=await fetch(base+'api/ai-agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:'Radio'})})
 assert(help.ok&&(await help.json()).response.includes('/aktual/radioaktual'))
 const searchHelp=await fetch(base+'api/ai-agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:'Koliko članaka ima?'})})
 assert(searchHelp.ok&&(await searchHelp.json()).response.includes('/aktual/arhiva/'))
 const scope=await page.evaluate(async()=>Promise.race([navigator.serviceWorker.ready.then(r=>r.scope),new Promise(resolve=>setTimeout(()=>resolve('timeout'),12000))]))
 assert.equal(scope,base)
 const origin='https://aktual-news-radio-3012.astraltern260.chatgpt.site'
 const ownMedia=/^https:\/\/aktual-news-radio-3012\.astraltern260\.chatgpt\.site\/api\/(?:music\/clip|voice-clip|speech\/clip)\/[a-f0-9]{64}\.mp3$/
 const radioContext=await browser.newContext({serviceWorkers:'block'})
 const unexpectedMedia=[]
 const portalOrigin=new URL(base).origin
 await radioContext.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),kind=request.resourceType()
   const ownGet=request.method()==='GET'&&url.origin===origin
   const ownDocument=ownGet&&kind==='document'&&url.href===origin+'/'
   const keys=[...url.searchParams.keys()],uniqueKeys=keys.length===new Set(keys).size
   const ownApi=ownGet&&((!url.search&&['/api/music/window','/api/playout','/api/speech/playout','/api/status','/api/catalog'].includes(url.pathname))||
     (url.pathname==='/api/voice-queue'&&uniqueKeys&&keys.length===1&&/^\d{1,12}$/.test(url.searchParams.get('after')||''))||
     (url.pathname==='/api/headlines'&&uniqueKeys&&keys.every(k=>['mode','edition','lang','cursor'].includes(k))&&url.search.length<=512&&['edition','page'].includes(url.searchParams.get('mode'))))
   if(ownDocument||(ownGet&&ownMedia.test(url.href))||ownApi||(url.origin===portalOrigin&&kind!=='media'))return route.continue()
   if(kind==='media'||kind==='xhr'||kind==='fetch')unexpectedMedia.push(url.origin+url.pathname)
   return route.abort()
 })
 const radioPage=await radioContext.newPage()
 let onStandalone=false
 try{
 await radioPage.goto(base+'radioaktual',{waitUntil:'domcontentloaded',timeout:18000})
 await radioPage.getByRole('button',{name:'Otvori radio',exact:true}).click({timeout:9000})
 // Six legacy radio sources are verified by controls and labels only.
 // Never click or download an external music station during CI.
 await radioPage.locator('[aria-label="Pokreni radio"]').waitFor({timeout:7000})
 for(const [index,name] of ['Synthwave','Classic Rock','Top Hits','Lo-Fi','Country','Jazz'].entries()){
   const station=radioPage.getByRole('button',{name:new RegExp('^0'+(index+1)+'\\s*'+name+'\\b','i')})
   assert.equal(await station.count(),1);assert(await station.isVisible())
 }
 const radioApp=await fetch(base+'radioaktual/manifest.webmanifest',{redirect:'error',signal:AbortSignal.timeout(10000)})
 assert.equal(radioApp.status,200);assert(radioApp.headers.get('content-type')?.includes('manifest+json'))
 const radioConfig=await radioApp.json()
 assert.equal(radioConfig.start_url,'/aktual/radioaktual');assert.equal(radioConfig.scope,'/aktual/radioaktual');assert.equal(radioConfig.display,'standalone')
 const newsRegion=radioPage.locator('[data-aktual-news-slot="radio-list"]')
 const newsLink=newsRegion.locator('a[data-aktual-news-canonical]')
 const newsHeader=radioPage.locator('[data-aktual-news-slot="header"] a[data-aktual-news-canonical]')
 assert.equal(await newsLink.count(),1);assert(await newsLink.isVisible())
 assert.equal(await newsHeader.count(),1);assert(await newsHeader.isVisible())
 assert.equal(await newsLink.getAttribute('href'),origin+'/');assert.equal(await newsHeader.getAttribute('href'),origin+'/')
 assert.equal(await radioPage.locator('[data-aktual-news-slot] button,[data-aktual-news-start],[data-aktual-news-transport]').count(),0,'Unexpected alternate inline News player')
 assert(await radioPage.evaluate(()=>[...document.querySelectorAll('audio')].every(a=>a.paused&&!a.getAttribute('src'))),'Unexpected autoplay before News navigation')
 // The seventh station is now a canonical link, not an inline transport.
 await Promise.all([radioPage.waitForURL(origin+'/',{waitUntil:'domcontentloaded',timeout:18000}),newsLink.click({timeout:7000})])
 onStandalone=true
 assert.equal(radioPage.url(),origin+'/');assert.match(await radioPage.title(),/^AKTUAL NEWS RADIO/)
 const start=radioPage.locator('#go'),stop=radioPage.locator('#stop')
 await start.waitFor({state:'visible',timeout:10000});assert.equal(await start.count(),1);assert(await stop.isVisible())
 assert(await radioPage.evaluate(()=>{const audio=[...document.querySelectorAll('audio')];return audio.length===3&&audio.every(a=>a.paused&&!a.getAttribute('src'))}),'Unexpected standalone autoplay')
 // Preserve the actual own original scheduled music proof on the canonical standalone player.
 const readable=async()=>{const r=await fetch(origin+'/api/music/window',{redirect:'error',signal:AbortSignal.timeout(10000)});assert.equal(r.status,200);const j=await r.json();assert.equal(j.kind,'immutable_music_window');assert.equal(j.segmentMs,32000);return j}
 const before=await readable()
 assert(before.current?.available===true||before.next?.available===true,'No authorized original music available for release audio verification')
 await start.click({timeout:7000})
 const activeMusic=()=>radioPage.evaluate(()=>[...document.querySelectorAll('audio')].filter(a=>!a.paused&&a.readyState>=3&&/^(?:bed|bedNext)$/.test(a.id)).map(a=>({src:a.src,t:a.currentTime})))
 await radioPage.waitForFunction(()=>[...document.querySelectorAll('audio')].some(a=>!a.paused&&a.readyState>=3&&/^(?:bed|bedNext)$/.test(a.id)&&a.src.includes('/api/music/clip/')),null,{timeout:25000})
 const a=await activeMusic();assert.equal(a.length,1);assert(ownMedia.test(a[0].src))
 await radioPage.waitForFunction(previous=>[...document.querySelectorAll('audio')].some(a=>!a.paused&&a.readyState>=3&&/^(?:bed|bedNext)$/.test(a.id)&&(a.src!==previous.src||a.currentTime>previous.t+.1)),a[0],{timeout:10000})
 const b=await activeMusic();assert.equal(b.length,1);assert(ownMedia.test(b[0].src))
 const after=await readable(),allowed=new Set([before.current,before.next,after.current,after.next].filter(x=>x?.available===true).map(x=>origin+x.url))
 assert(allowed.has(a[0].src)&&allowed.has(b[0].src),'Music was not an available authorized original schedule slot')
 assert(await radioPage.evaluate(pattern=>[...document.querySelectorAll('audio')].every(a=>!a.getAttribute('src')||new RegExp(pattern).test(a.src)),ownMedia.source),'Unexpected audio source')
 assert.equal(unexpectedMedia.length,0,'Unexpected external media request was blocked')
 console.log('CHECK 7 radio controls, canonical standalone navigation and actual original scheduled audio progression',a[0].t,b[0].t)
 }finally{
  try{
   if(onStandalone&&radioPage.url()===origin+'/')await radioPage.locator('#stop').click({timeout:7000})
   await radioPage.waitForFunction(()=>[...document.querySelectorAll('audio')].every(a=>a.paused),null,{timeout:7000})
  }finally{await radioContext.close()}
 }
 console.log('CHECK Chrome hydrated' ,await page.locator('.pl-article-title').count(),'scope',scope)
 const cover=page.locator('.pl-article-img').first()
 await cover.evaluate(img=>img.dispatchEvent(new Event('error')))
 await page.waitForFunction(()=>{const img=document.querySelector('.pl-article-img');return img?.dataset.illustration==='yes'&&img.complete&&img.naturalWidth>0},null,{timeout:10000})
 console.log('CHECK fallback image',await cover.getAttribute('src'))
 for(const path of ['politika','sport','biznis','tehnologija','turizam','lifestyle','kanal/zagreb']){
  await page.goto(base+path,{waitUntil:'load',timeout:18000})
  const covers=page.locator('img[src^="/aktual/nermin-photos/"]')
  const expected={politika:4,sport:4,biznis:2,tehnologija:1,turizam:3,lifestyle:1,'kanal/zagreb':4}
  await covers.evaluateAll(images=>images.forEach(img=>{img.loading='eager'}))
  const dimensions=await covers.evaluateAll(async images=>Promise.all(images.map(async img=>{
   await img.decode()
   return img.currentSrc.startsWith(location.origin+'/aktual/')&&img.naturalWidth>0&&img.getBoundingClientRect().height>0
  })))
  console.log('CHECK decoded',path,dimensions.length,dimensions.every(Boolean))
  assert(dimensions.length>=expected[path]&&dimensions.every(Boolean))
 }
 await page.goto(base+'radioaktual',{waitUntil:'load'})
 await page.getByRole('button',{name:'Otvori radio',exact:true}).click({timeout:9000})
 await page.locator('[aria-label="Pokreni radio"]').waitFor({timeout:9000})
 console.log('CHECK radio page opens player')
 const rosterContext=await browser.newContext({serviceWorkers:'block'})
 try{
  const network=await rosterContext.newPage()
  const roster=await network.goto(base+'mreza',{waitUntil:'domcontentloaded',timeout:20000})
  assert.equal(roster.status(),200)
  await network.getByText('Aktivnost nije potvrđena',{exact:false}).first().waitFor({timeout:15000})
  const bodyBefore=await network.locator('body').innerText()
  assert(!bodyBefore.includes('2378 online'))
  await network.getByPlaceholder('Pretraži zemlju, server, URL...').fill('v10-test-no-matching-registry-entry')
  await network.waitForFunction(old=>document.body.innerText!==old,bodyBefore,{timeout:15000})
  const registry=await (await get('api/network-agents','json')).json()
  assert.equal(registry.registered,2378)
  assert.equal(registry.registry.length,registry.registered)
  assert.equal(registry.online,null)
  assert.equal(registry.stats.active,null)
  assert(registry.registry.every(e=>e.status==='unverified'))
  console.log('CHECK V10 network roster real browser hydrated/filter changed; activity unverified')
 }finally{await rosterContext.close()}
 await page.goto(base+'objavi/',{waitUntil:'load'})
 await page.waitForFunction(()=>document.querySelector('[name=country]').options.length===201)
 assert.equal(await page.locator('[name=type] option').count(),6)
 await page.locator('[name=headline]').fill('Provjera pripreme')
 await page.locator('[name=body]').fill('Urednički test na uređaju.')
 await page.locator('[name=picture]').setInputFiles('assets/nermin-photos/politika-800.webp')
 await page.locator('[name=reviewed]').check()
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:9000}),page.locator('#backup').click()])
 const draft=JSON.parse(await readFile(await download.path(),'utf8'))
 assert(draft.photo.startsWith('data:image/webp;base64,')&&draft.title==='Provjera pripreme')
 assert(download.suggestedFilename().endsWith('.json'))
 console.log('CHECK local preparation without publishing a test story')
}finally{await browser.close()}
const stories=await(await get('api/komentari?country=hrvatska','json')).json()
assert(stories.length>=5)
for(const s of stories)assert((await(await get(s.url,'text/html')).text()).includes('OpinionNewsArticle'))
const latest=await get('api/news?country=hrvatska','json')
const recheck=await fetch(latest.url,{headers:{'if-none-match':latest.headers.get('etag')}})
console.log('CHECK conditional',recheck.status)
const me=await(await get('api/news?country=crna-gora','json')).json()
assert(me.items.length>0&&me.items.every(i=>i.language==='sr'))
console.log('CHECK Montenegro',me.items.length)
for(const slug of ['bih','slovenija','srbija','crna-gora','makedonija','kosovo']){
 const [card]=await(await get('api/komentari?country='+slug,'json')).json()
 assert(xml.includes(new URL(card.url,base).href))
 assert((await(await get(card.url,'text/html')).text()).includes('OpinionNewsArticle'))
}
const portrait=await get('nermin-photos/github/nermin-sefic.webp','image/webp')
assert(Buffer.from(await portrait.arrayBuffer()).toString('ascii',0,4)==='RIFF')
for(const slug of ['','nermin-sefic','gnk-asg','gnk-dinamo','radioaktual']){
 const html=await(await get(slug,'text/html')).text()
 assert(html.includes('rel="canonical" href="'+base+slug+'"'))
 assert(xml.includes('<loc>'+base+slug+'</loc>'))
 assert(html.includes('href="/aktual/radioaktual"')&&html.includes('#GNKDinamoLtd')&&html.includes('#NerminSefić'))
 assert.equal(html.split('name="keywords"').length,2)
 assert(!html.includes('content="noindex'))
}
const typo=await fetch(base+'nerin-sefic',{redirect:'manual'})
assert(typo.status===308&&typo.headers.get('location')===base+'nermin-sefic')
console.log('CHECK metadata, sitemap, linked tags and spelling redirect')
for(const path of ['sport','kanal/zagreb','nermin-sefic']){
  const target=new URL(path+'?utm_source=link',base)
  const alias=await fetch(new URL(path+'/?utm_source=link',base),{redirect:'manual'})
  assert.equal(alias.status,308)
  assert.equal(alias.headers.get('location'),target.href)
  const final=await get(path,'text/html')
  assert((await final.text()).includes('rel="canonical" href="'+new URL(path,base).href+'"'))
}
for(const path of ['not-a-known-section/','api/news/']){
  assert.equal((await fetch(new URL(path,base),{redirect:'manual'})).status,404)
}
console.log('CHECK known page aliases, preserved query and scoped 404s')
const socTarget='https://aktualmedia.netlify.app/'
const soc=await fetch(new URL('?napadi=1',base),{redirect:'manual',signal:AbortSignal.timeout(12000)})
assert.equal(soc.status,302)
assert.equal(soc.headers.get('location'),socTarget)
assert.equal(soc.headers.get('cache-control'),'no-store')
assert.equal((await fetch(new URL('?napadi=1&admin=1',base),{redirect:'manual'})).status,403)
const panel=await fetch(socTarget,{redirect:'error',signal:AbortSignal.timeout(15000)})
assert.equal(panel.status,200)
assert.match(await panel.text(),/<title[^>]*>[^<]*SENTINEL SHIELD SOC/i)
assert.match(html,/<a\b[^>]*\bhref="https:\/\/aktualmedia\.netlify\.app\/"[^>]*>/i)
console.log('CHECK authorized SOC departure and unchanged production homepage')
const photoMap=await(await get('image-sitemap.xml','xml')).text()
const listedPhotoMap=await readFile(new URL('./assets/image-sitemap.xml',import.meta.url),'utf8')
function imageGroups(content){
  assert.match(content,/<urlset\b[^>]*xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/)
  const rows=[...content.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  assert(rows.length>0)
  const pages=new Map()
  for(const [,body] of rows){
    const [[,loc],...rest]=[...body.matchAll(/<loc>(.*?)<\/loc>/g)]
    const images=[...body.matchAll(/<image:image>([\s\S]*?)<\/image:image>/g)]
    assert(rest.length===0&&loc.startsWith(base)&&!pages.has(loc)&&images.length>0&&images.length<=1000)
    pages.set(loc,images.map(([,info])=>info.trim()).sort())
  }
  return [...pages.entries()].sort()
}
assert.deepEqual(imageGroups(photoMap).filter(([,imgs])=>!imgs.every(i=>i.includes('gnk-asg.hr/aktual/slike/')||i.includes('gnk-asg.hr/aktual/nermin-photos/komentar-'))),imageGroups(listedPhotoMap))
console.log('CHECK V10 image sitemap unique pages and unchanged declared image groups')
await import("./branding.test.mjs")
const dynamicPhotos=imageGroups(photoMap).filter(([url])=>/\/slika-[1-6]\/$/.test(url))
for(const [url] of dynamicPhotos.slice(0,3)){
 assert(xml.includes('<loc>'+url+'</loc>'))
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)})
 assert.equal(r.status,200)
 const html=await r.text()
 assert(html.includes('rel="canonical" href="'+url+'"')&&html.includes('"@type":"ImageObject"')&&html.includes('name="geo.region"'))
}
const archiveCovers=JSON.parse(await readFile('covers.json','utf8'))
for(const [slug,cover] of Object.entries(archiveCovers)){
 const page=base+'komentari/'+slug+'/'
 assert(xml.includes('<loc>'+page+'slika-1/</loc>')&&photoMap.includes('<loc>'+page+'slika-1/</loc>')&&photoMap.includes('https://gnk-asg.hr'+cover.path))
}
console.log('CHECK V2 photo pages listed',dynamicPhotos.length)
for(const slug of ['adria-bank-project-update','gnk-asg-504-milijuna-eura-prihoda']){
  const url=base+slug+'/'
  const archived=await(await get(slug+'/','text/html')).text()
  assert(archived.includes('rel="canonical" href="'+url+'"')&&archived.includes('article:published_time'))
  assert(xml.includes('<loc>'+url+'</loc>'))
  assert(!/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(archived))
  const alias=await fetch(base+slug,{redirect:'manual'})
  assert.equal(alias.status,308); assert.equal(alias.headers.get('location'),url)
  if(slug.startsWith('adria'))assert(archived.includes('nije dostupno u ovoj arhivskoj kopiji'))
  else{
    const images=[...new Set([...archived.matchAll(/src="(img\/[\w-]+\.webp)"/g)].map(m=>m[1]))]
    assert.equal(images.length,10)
    for(const photo of images)assert.equal(Buffer.from(await(await get(slug+'/'+photo,'image/webp')).arrayBuffer()).toString('ascii',0,4),'RIFF')
  }
}
console.log('CHECK two original archive routes, both canonical, original publication metadata and ten WebP')
for(const src of ['/assets/brand/aktual-media-mark.svg','/assets/brand/aktual-media-hr.svg','/assets/editorial/adria-bank-project-20261012-hr.svg','/assets/people/nermin-sefic/nermin-sefic-01-official-desk-portrait.webp']){
  const old=await fetch(new URL(src,base),{redirect:'error',signal:AbortSignal.timeout(12000)})
  assert.equal(old.status,200,src)
  assert(old.headers.get('content-type')?.startsWith('image/'),src)
}
console.log('CHECK archived images already served by exact first-party shared URLs')
const indexKey=(await import('./indexnow.json',{with:{type:'json'}})).default.key
const ownership=await fetch(base+indexKey+'.txt')
assert.equal(await ownership.text(),indexKey)
console.log('CHECK scoped IndexNow file')
const archivePage=await(await get('arhiva/','text/html')).text()
assert(archivePage.includes('gnk-asg-504-milijuna-eura-prihoda/')&&archivePage.includes('adria-bank-project-update/')&&archivePage.split('<li>').length>900)
const gallery=await(await get('nermin-sefic-fotografije/','text/html')).text()
assert.equal(gallery.split('<figure>').length-1,65)
assert(gallery.includes('ImageGallery')&&photoMap.includes(base+'nermin-sefic-fotografije/'))
assert(html.includes('href="/aktual/arhiva/"')&&xml.includes(base+'arhiva/'))
console.log('CHECK archive and 65 gallery entries')
const published=JSON.parse(await readFile('editorial.json','utf8'))
for(const post of published.filter(p=>p.images?.[0]?.path?.startsWith('/aktual/objave-slike/'))){
 const path=post.images[0].path
 assert(xml.includes('https://gnk-asg.hr'+post.url)&&photoMap.includes('https://gnk-asg.hr'+path))
 assert(archivePage.includes(post.url))
 assert(Buffer.from(await(await get(path,'image/webp')).arrayBuffer()).toString('ascii',0,4)==='RIFF')
}
// Browser and HTTP handles can linger after all awaited assertions complete.
assert.equal(process.exitCode ?? 0,0)
process.stdout.write('CHECK completed all public assertions\n',()=>process.exit(0))

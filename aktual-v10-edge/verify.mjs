import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const base='https://gnk-asg.hr/aktual/'
async function get(url,mime){
 const r=await fetch(new URL(url,base),{redirect:'manual',signal:AbortSignal.timeout(30000)})
 console.log('CHECK',url,r.status,r.headers.get('content-type'))
 assert.equal(r.status,200)
 assert.equal(r.headers.get('x-aktual-source'),'405473b50d11a0abef77dd217536a4759670d611')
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
const xml=await (await get('sitemap.xml','xml')).text()
const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
assert(urls.length===287&&urls.every(m=>m[1].startsWith(base)))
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
 const scope=await page.evaluate(async()=>Promise.race([navigator.serviceWorker.ready.then(r=>r.scope),new Promise(resolve=>setTimeout(()=>resolve('timeout'),12000))]))
 assert.equal(scope,base)
 console.log('CHECK Chrome hydrated',await page.locator('.pl-article-title').count(),'scope',scope)
}finally{await browser.close()}

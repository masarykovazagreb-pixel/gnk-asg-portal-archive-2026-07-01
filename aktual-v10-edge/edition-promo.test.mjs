import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {registerHooks} from 'node:module'
import {editionPromo} from './edition-promo.js'
const hr='/aktual/priopcenja/gnk-asg-limited-edition-2027-najava-medjunarodne-akcije-s-1-000-poklon-p-377a1c189661/'
const en='/aktual/priopcenja/gnk-asg-limited-edition-2027-one-global-allocation-of-1-000-complimentar-74e79f838c3d/'
const date='2026-12-24T08:30:00Z'
const rows=[
  {url:hr,title:'HR',lang:'hr',country:'hrvatska',type:'Priopćenje',route:'biznis',section:'Gospodarstvo',date,images:[{path:'/hr.webp'}],front:true},
  {url:en,title:'EN',lang:'en',country:'sad',type:'Priopćenje',route:'biznis',section:'Gospodarstvo',date,images:[{path:'/en.webp'}],front:true}
]
const guide={...rows[1],url:'/aktual/priopcenja/gnk-asg-limited-edition-2027-gift-box-entry-guide-and-four-serving-ideas-f16306c4e81e/',images:[{path:'/aktual/slike/f16306c4e81e2e0e1aad516a7f8834e006114a9462f57448c0e170d7b1829dcb-0.webp'}]}
const now=Date.parse(date)
assert.match(editionPromo(false,[...rows,guide],now),/img loading="lazy"/)
assert.match(editionPromo(false,[...rows,guide],now),/f16306c4e81e/)
assert.doesNotMatch(editionPromo(false,[{...guide,images:[{path:'//unsafe.example/test'}]}],now),/<img/)

assert.match(editionPromo(true,rows,now),/Registration is not open yet/)
assert.match(editionPromo(false,rows,now),/Registration is not open yet/)
assert.match(editionPromo(true,[rows[1]],now),/lang="en"/)
assert.equal(editionPromo(false,[rows[0]],now),'')
assert.equal(editionPromo(false,[],now),'')
assert.equal(editionPromo(false,[{...rows[1],type:'Vijest'}],now),'')
assert.equal(editionPromo(false,rows,Date.parse('2026-12-23T23:59:59Z')),'')
assert.equal(editionPromo(false,rows,Date.parse('2027-01-15T00:00:00Z')),'')
// Exercise the real fetch entrypoint. This shim supplies the CF runtime bindings;
// HTMLRewriter is simulated for head/body injection, not a CF integration test.
registerHooks({
 resolve(specifier,ctx,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export class DurableObject {}',shortCircuit:true};if(specifier.endsWith('.json'))return {url:new URL(specifier,ctx.parentURL).href,shortCircuit:true};return next(specifier,ctx)},
 load(url,ctx,next){if(url.endsWith('.json')){const {readFileSync}=process.getBuiltinModule('fs');return {format:'module',source:'export default '+readFileSync(new URL(url),'utf8'),shortCircuit:true}}return next(url,ctx)}
})
globalThis.HTMLRewriter=class{
 constructor(){this.handlers=[]}
 on(selector,handler){this.handlers.push([selector,handler]);return this}
 transform(r){const handlers=this.handlers;const stream=new TransformStream();(async()=>{let html=await r.text();for(const [selector,h] of handlers){if(!['head','body'].includes(selector))continue;h.element({append(t){html=html.replace('</'+selector+'>',()=>t+'</'+selector+'>')}})};const w=stream.writable.getWriter();await w.write(new TextEncoder().encode(html));await w.close()})().catch(err=>stream.writable.abort(err));return new Response(stream.readable,{status:r.status,headers:r.headers})}
}
const {default:worker}=await import('./worker.js')
const pages=JSON.parse(await readFile(new URL('./pages.json',import.meta.url)))
const editions=JSON.parse(await readFile(new URL('./assets/izdanja.json',import.meta.url)))
const routes=Object.keys(pages).filter(x=>x.startsWith('/aktual/?country='))
assert.equal(routes.length,201)
assert.equal(Object.keys(editions).length,201)
let calls=0
let visible=[...rows,guide]
let assetStatus=200
const quizHtml=await readFile(new URL('./assets/limited-edition-quiz.html',import.meta.url),'utf8')
const env={PRESS:{getByName(){return {async list(){calls++;return visible}}}},ASSETS:{async fetch(req){if(new URL(req.url).pathname==='/limited-edition-quiz.html')return new Response(quizHtml,{status:assetStatus});return new Response('<html><head><title>Fixture</title></head><body><main>Existing body</main></body></html>',{status:assetStatus})}}}
Date.now=()=>now
async function request(path,method='GET'){const res=await worker.fetch(new Request('https://gnk-asg.hr'+path,{method}),env);return [res,await res.text()]}
for(const path of [...routes,'/aktual/']){
 const before=calls
 const [res,html]=await request(path)
 assert.equal(res.status,200,path)
 assert.equal(calls-before,1,path)
 const cards=[...html.matchAll(/<aside class="am-edition-promo"[\s\S]*?<\/aside>/g)]
 assert.equal(cards.length,1,path)
 const card=cards[0][0]
 assert.match(card,/lang="en"/)
 assert.match(card,/href="https:\/\/gnk-asg\.hr\/aktual\/\?radio=1">Open Aktual Radio<\/a>/)
 assert.doesNotMatch(card,/\/radio\/player\/|Listen to Aktual Radio/)
 assert.ok(card.includes(guide.url),path)
 assert.equal([...card.matchAll(/<a /g)].length,5,path)
 assert.match(card,/Explore Adria Aktual TV · planned 2027/);assert.match(card,/Registration is not open yet/);assert.match(card,/href="\/aktual\/limited-edition-quiz\/"/)
 assert.match(card,/<img loading="lazy"/);assert.doesNotMatch(card,/<form|<input|<script/)
 assert.match(html,/<main>Existing body<\/main>/)
 assert.match(html,/desk-v3\.css/)
}
for(const path of ['/aktual/biznis','/aktual/radioaktual','/aktual/?country=__proto__','/aktual/?country=no-such-country']){
 const [,html]=await request(path)
 assert.doesNotMatch(html,/am-edition-promo/,path)
}
let [,html]=await request('/aktual/?country=hrvatska&lang=en')
assert.match(html,/<aside[^>]*lang="en"/)
visible=[rows[0]]
;[,html]=await request('/aktual/?country=japan')
assert.doesNotMatch(html,/am-edition-promo/)
Date.now=()=>Date.parse('2027-01-15T00:00:00Z')
visible=rows
;[,html]=await request('/aktual/?country=hrvatska')
assert.doesNotMatch(html,/am-edition-promo/)
Date.now=()=>now
assetStatus=404
const [res,invalid]=await request('/aktual/?country=hrvatska')
assert.equal(res.status,404)
assert.doesNotMatch(invalid,/am-edition-promo/)
assetStatus=200
const [qr,qh]=await request('/aktual/limited-edition-quiz/')
assert.equal(qr.status,200);assert.match(qh,/Not quite. Try again!/);assert.match(qh,/href="#application" data-answer="8"/);assert.match(qh,/entry-panel:target\{display:block;position:fixed/);assert.equal([...qh.matchAll(/href="#retry" data-answer=/g)].length,3);assert.match(qh,/wrong-feedback:target\{display:block\}/);assert.match(qh,/readonly value="test@example.invalid"/);assert.match(qh,/Send application — not open/);assert.doesNotMatch(qh,/fetch\(|localStorage|mailto:/);assert.equal(qr.headers.get('x-robots-tag'),'noindex, nofollow');assert.match(qr.headers.get('content-security-policy'),/connect-src 'none'/)
const [post]=await request('/aktual/limited-edition-quiz/','POST');assert.equal(post.status,405)
console.log('PASS 202/202 central + edition worker.fetch routes with simulated CF bindings; expiry, absence, fallbacks and unrelated pages checked')


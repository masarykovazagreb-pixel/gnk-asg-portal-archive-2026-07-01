import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({resolve(s,c,n){if(s==='cloudflare:workers')return {url:'data:text/javascript,export class DurableObject {}',shortCircuit:true};if(s.endsWith('.json'))return {url:new URL(s,c.parentURL).href,shortCircuit:true};return n(s,c)},load(u,c,n){if(u.endsWith('.json'))return {format:'module',source:'export default '+process.getBuiltinModule('fs').readFileSync(new URL(u),'utf8'),shortCircuit:true};return n(u,c)}})
const {articlePromo}=await import('./edition-promo.js')
const {article}=await import('./display.js')
const {enPage}=await import('./world.js')
const guide='/aktual/priopcenja/gnk-asg-limited-edition-2027-gift-box-entry-guide-and-four-serving-ideas-f16306c4e81e/'
const row={url:guide,lang:'en',type:'Priopćenje'}
const a={url:'/aktual/analize/test-abcdef123456/',lang:'hr',country:'hrvatska',home:'gnk-aktual',portal:'Aktual Media',type:'Analiza',route:'biznis',section:'Gospodarstvo',date:'2026-12-24T10:00:00Z',seo:'Test',title:'Test',description:'Fixture only',subtitle:'Test',author:'Aktual Media',keywords:'test',tags:[],sources:[],images:[{path:'/test.webp',alt:'Test',credit:'Test'}],body:'Test text.',englishBrief:['Test English','Economy','Test body']}
const now=Date.parse('2026-12-24T11:00:00Z');Date.now=()=>now
assert.match(articlePromo(a,[row]),/f16306c4e81e/)
assert.equal(articlePromo(row,[row]),'')
assert.equal(articlePromo(a,[]),'')
const html=await article(a,[row]).text()
assert.equal((html.match(/class="am-edition-promo"/g)||[]).length,1)
assert.ok(html.includes('f16306c4e81e'))
assert.match(html,/Registration is not open yet/)
const en=await enPage(a,[row]).text()
assert.equal((en.match(/class="am-edition-promo"/g)||[]).length,1)
assert.ok(en.includes('f16306c4e81e'))
assert.doesNotMatch(await article(a,[]).text(),/am-edition-promo/)
console.log('PASS article HR, English brief, no duplicate self-promotion, missing guide fail-closed')

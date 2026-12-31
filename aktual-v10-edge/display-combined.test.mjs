import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {officialSourceNav} from './official-source-nav.mjs'
const root=new URL('./',import.meta.url)
const host='https://gnk-asg.hr'
// Renderer-only test; the real Durable Object/Cloudflare platform and persistence
// are intentionally excluded. The renderer imports these three pure helpers.
const hook=registerHooks({
 load(url,context,nextLoad){
  if(url===new URL('press.js',root).href)return {format:'module',shortCircuit:true,source:
   "export const host='https://gnk-asg.hr', root='/aktual/'; export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\"','&quot;')"}
  if(url.startsWith(root.href)&&url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(JSON.parse(readFileSync(new URL(url),'utf8')))}
  return nextLoad(url,context)
 }
})
const {article,expand}=await import('./display.js')
hook.deregister()
const row=(id,data={})=>({url:'/aktual/analize/test-'+id+'/',title:'Aktual TV '+id,subtitle:'Uvod',description:'Odobreni opis & detalji',body:'Provjereni testni sadržaj.',section:'Tehnologija',route:'tehnologija',country:'hrvatska',lang:'hr',date:'2026-12-20T12:00:00Z',portal:'Aktual Media',type:'Analiza',home:'',seo:'Aktual TV '+id,author:'Aktual Media',sources:[],images:[{path:'/aktual/slike/1.webp',alt:'Test & opis',credit:'Test'}],tags:['#AktualMedia','#AktualTV'],keywords:'Aktual TV',ai:true,...data})
test('actual renderer keeps single canonical, H1, RSS autodiscovery and Twitter alt',async()=>{
 const a=row(1)
 const html=await article(a,[a,row(2),row(3,{lang:'en'}),row(4,{title:'Adria Bank'})]).text()
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1)
 assert.equal((html.match(/<h1>/g)||[]).length,1)
 assert.equal((html.match(/type="application\/rss\+xml"/g)||[]).length,1)
 assert.equal((html.match(/name="twitter:image:alt"/g)||[]).length,1)
 assert(html.includes('href="'+row(2).url+'"'))
 assert(!html.includes('href="'+row(3).url+'"'))
 assert(!html.includes('href="'+row(4).url+'"'))
 assert(html.includes('content="Test &amp; opis"'))
})
test('actual central RSS expansion contains escaped description, one old item, valid canonical GUID',async()=>{
 const base='<rss><channel><title>Aktual Media</title><item><title>Legacy</title></item></channel></rss>'
 const res=await expand(new Response(base,{headers:{'content-type':'application/rss+xml','etag':'old'}}),'api/rss/central',[row(1),row(2,{description:undefined})])
 const xml=await res.text()
 assert.equal((xml.match(/<item>/g)||[]).length,3)
 assert.equal((xml.match(/<description>/g)||[]).length,1)
 assert(xml.includes('<description>Odobreni opis &amp; detalji</description>'))
 assert(xml.includes('<guid isPermaLink="true">'+host+row(1).url+'</guid>'))
 assert(xml.includes('<item><title>Legacy</title></item>'))
 assert.equal(res.headers.get('etag'),null)
})

test('official discovery navigation uses only same-origin confirmed routes',()=>{
 const nav=officialSourceNav()
 const paths=[...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1])
 assert.deepEqual(paths,['/aktual/api/rss/central','/gnk-aktual/novosti/rss-izvori/','/aktual/izvori-uzivo/'])
 assert(paths.every(path=>new URL(path,host).origin===host))
 assert.doesNotMatch(nav,/pages\.dev|netlify\.app/)
 const worker=readFileSync(new URL('worker.js',root),'utf8')
 assert.match(worker,/if\(!p\)el\.append\(officialSourceNav\(\),\{html:true\}\)/)
 assert.doesNotMatch(worker,/aktual-media\.pages\.dev\/aktual\/izvori\//)
 assert.match(worker,/<a href="\/aktual\/api\/rss\/central">RSS Aktual Media<\/a>/)
})

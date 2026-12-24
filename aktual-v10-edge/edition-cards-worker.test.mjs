import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'

const pressURL=new URL('./press.js',import.meta.url)
const hook=registerHooks({load(url, context, next) {
  if(url===pressURL.href) return {format:'module',shortCircuit:true,source:`
     export const host='https://gnk-asg.hr', root='/aktual/', escape=String, sections={}
     export class Press {}
     export const authorize=()=>null
  `}
  if(url.startsWith('file:')&&url.endsWith('.json')) return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(JSON.parse(readFileSync(new URL(url),'utf8')))}
  return next(url,context)
}})
const {default:worker}=await import('./worker.js')
hook.deregister()

// Mimic only the element append calls made by the worker for these fixtures.
class Rewriter {
  handlers=new Map()
  on(tag,handler){this.handlers.set(tag,handler);return this}
  transform(original){
    const headers=new Headers(original.headers)
    const body=original.text().then(html=>{
       for(const tag of ['head','body']){
         this.handlers.get(tag)?.element({append(s){
           html=html.replace('</'+tag+'>',()=>s+'</'+tag+'>')
         }})
       }
       return html
    })
    return {text:()=>body,status:original.status,headers}
  }
}
globalThis.HTMLRewriter=Rewriter
const stories=[
  {country:'njemacka',lang:'de',title:'EZB',url:'/aktual/vijesti/die-ezb-hebt-die-leitzinsen-an-was-sich-am-23-dezember-andert-9b5385680755/'},
  {country:'nauru',lang:'en',title:'Naoero',url:'/aktual/vijesti/naoero-s-high-seas-treaty-date-what-changes-on-27-december-4e7ca5569d43/'}
].map(s=>({...s,front:false,date:'2026-12-17T15:00:00Z',images:[{path:'/aktual/test.webp'}],type:'Vijest',section:'Gospodarstvo',route:'biznis'}))
const localLangs={njemacka:'de',nauru:'en',italija:'it',hrvatska:'hr'}
const env={
  PRESS:{getByName:()=>({list:async()=>stories})},
  ASSETS:{fetch:async()=>new Response('<html><head></head><body><main></main></body></html>')},
  SYNC:{fetch:async(request)=>{
    const country=new URL(request).pathname.split('/').at(-1)
    return Response.json({country,localLanguage:localLangs[country],lastRun:Date.now(),stats:[],items:[]})
  }}
}
const run=path=>worker.fetch(new Request('https://gnk-asg.hr'+path),env)

test('actual worker serves exact canonicals in national API and page only',async()=>{
  for(const s of stories){
    const other=stories.find(x=>x!==s)
    const query='country='+s.country+'&lang='+s.lang
    const api=await run('/aktual/api/news?'+query)
    const page=await run('/aktual/?'+query)
    assert.equal(api.status,200)
    assert.equal(page.status,200)
    const cards=(await api.json()).items
    assert.equal(cards.filter(x=>x.link===s.url).length,1)
    assert.ok(!cards.some(x=>x.link===other.url))
    const html=await page.text()
    assert.equal(html.split('href="'+s.url+'"').length,2)
    assert.ok(!html.includes(other.url))
  }
  for(const path of ['/aktual/','/aktual/?lang=en','/aktual/?country=italija','/aktual/api/news?country=italija','/aktual/?country=njemacka&lang=en','/aktual/api/news?country=njemacka&lang=en']){
     const response=await run(path)
     assert.equal(response.status,200,path)
     const body=await response.text()
     for(const s of stories) assert.ok(!body.includes(s.url),path+' leaked '+s.url)
  }
})

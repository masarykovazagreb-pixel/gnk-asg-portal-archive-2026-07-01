import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'

const editionsURL=new URL('./assets/izdanja.json',import.meta.url)
const pressURL=new URL('./press.js',import.meta.url)
const hook=registerHooks({load(url, context, next) {
  if(url===pressURL.href) return {format:'module',shortCircuit:true,source:"export const host='https://gnk-asg.hr', escape=String"}
  if(url.startsWith('file:')&&url.endsWith('.json')) return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(JSON.parse(readFileSync(new URL(url),'utf8')))}
  return next(url,context)
}})
const {selectDesk,mix,rail}=await import('./world.js')
hook.deregister()
const editions=JSON.parse(readFileSync(editionsURL,'utf8'))
const stories=[
  {country:'njemacka',lang:'de',title:'EZB',url:'/aktual/vijesti/die-ezb-hebt-die-leitzinsen-an-was-sich-am-23-dezember-andert-9b5385680755/'},
  {country:'nauru',lang:'en',title:'Naoero',url:'/aktual/vijesti/naoero-s-high-seas-treaty-date-what-changes-on-27-december-4e7ca5569d43/'}
].map(s=>({...s,front:false,date:'2026-12-17T15:00:00Z',images:[{path:'/aktual/test.webp'}],type:'Vijest',section:'Gospodarstvo',route:'biznis'}))
const undistributed={...stories[0],title:'Unrelated',url:'/aktual/vijesti/unrelated/'}
const records=[...stories,undistributed]
const exact=(out,s)=>out.filter(a=>a.link===s.url)

test('each canonical appears once in its edition JSON and rendered card',()=>{
  for(const s of stories){
    const cards=selectDesk(records,s.country,s.lang==='en',true)
    const selected=exact(cards,s)
    assert.equal(selected.length,1)
    assert.equal(selected[0].language,s.lang)
    assert.equal(exact(mix([],cards,18,0),s).length,1)
    assert.equal(rail(cards).split('href="'+s.url+'"').length,2)
  }
})
test('no fanout to another country, English-only mode or the general homepage',()=>{
  for(const country of Object.keys(editions)) for(const en of [false,true]) {
    const general=selectDesk(records,country,en,false)
    const regional=selectDesk(records,country,en,true)
    for(const s of stories){
      assert.equal(exact(general,s).length,0)
      assert.equal(exact(regional,s).length,+(country===s.country&&(!en||s.lang==='en')))
    }
    assert.equal(exact(regional,undistributed).length,0)
  }
})

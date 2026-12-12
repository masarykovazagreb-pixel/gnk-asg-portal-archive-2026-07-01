import fs from 'node:fs'
import assert from 'node:assert/strict'
import pages from './pages.json' with {type:'json'}
let fixed=0,checked=0
for(const key of Object.values(pages)){
 const path='assets'+key,original=fs.readFileSync(path,'utf8')
 // Cover SSR, preload, and serialized React props without double-prefixing.
 const html=original.replaceAll(/(?<=["'])\/nermin-photos\//g,'/aktual/nermin-photos/').replaceAll('https://gnk-asg.hr/nermin-photos/','https://gnk-asg.hr/aktual/nermin-photos/')
 for(const [,src] of html.matchAll(/<img\b[^>]*?\bsrc="(\/[^"]+)"/g)){
  assert(src.startsWith('/aktual/'),src)
  assert(fs.statSync('assets/'+src.slice(8).split('?')[0]).size>100,src)
  checked++
 }
 if(html!==original){fs.writeFileSync(path,html);fixed++}
}
console.log('CHECK local images',checked,'pages normalized',fixed)

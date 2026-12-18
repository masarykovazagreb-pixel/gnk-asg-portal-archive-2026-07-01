import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {radioManifest,route,nav,ui} from './radio-app.mjs'
assert.equal(radioManifest.start_url,route)
assert.equal(radioManifest.id,route)
assert.equal(radioManifest.scope,route)
assert.equal(radioManifest.display,'standalone')
for(const x of radioManifest.icons){
 const raw=readFileSync(new URL('./assets'+x.src.replace('/aktual',''),import.meta.url))
 assert.equal(raw.readUInt32BE(16)+'x'+raw.readUInt32BE(20),x.sizes)
}
for(const en of [true,false]){
 assert.equal((nav(en).match(/<a /g)||[]).length,6)
 assert.match(ui(en),/iPhone \/ Safari/)
 assert.match(ui(en),/data-install-offer hidden/)
 assert.match(ui(en),/Android/)
}
const s=readFileSync(new URL('./worker.js',import.meta.url),'utf8')
assert.match(s,/if\(radioPage\)el.remove\(\)/)
assert.match(s,/if\(p==='manifest.webmanifest'\)return asset/)
console.log('manifest, isolated general PWA, icon sizes, HR/EN six links, button fallback: OK')
const vm=await import('node:vm')
const script=readFileSync(new URL('./assets/deploy/radio-install.js',import.meta.url),'utf8')
function dry(pathname,search){
 const callbacks=[];let opened=false,clicks=0,plays=0
 const dom={readyState:'complete',addEventListener(){},querySelector(s){
 if(s.includes('Pokreni'))return opened?{click(){plays++}}:null
 if(s.includes('AKTUAL MEDIA RADIO'))return {click(){opened=true;clicks++}}
 return null}}
 vm.runInNewContext(script,{window:{addEventListener(){}},location:{pathname,search},URLSearchParams,document:dom,setTimeout(fn){callbacks.push(fn)}})
 while(callbacks.length)callbacks.shift()()
 return {opened,clicks,plays}
}
assert.deepEqual(dry('/aktual/radioaktual',''),{opened:true,clicks:1,plays:0})
assert.deepEqual(dry('/aktual/','?radio=1'),{opened:true,clicks:1,plays:0})
assert.deepEqual(dry('/aktual/',''),{opened:false,clicks:0,plays:0})
assert.deepEqual(dry('/aktual/sport','?radio=1'),{opened:false,clicks:0,plays:0})
console.log('existing widget toggle once on both deep links; no playback, ordinary pages unchanged (mock)')

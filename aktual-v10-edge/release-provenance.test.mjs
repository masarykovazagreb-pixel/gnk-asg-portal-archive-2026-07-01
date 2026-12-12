import {test} from 'node:test'
import assert from 'node:assert/strict'
import {soleVersion,stampedSha,validateBaseline,parseBranchTip} from './release-provenance.mjs'
const live='23f5869e-026b-4f53-b17e-19b959df91e8',base='db17a006f60fb5ddad08e657dc50c8fae37d6153',current='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const good={base,current,branchTip:current,checkout:current,firstParents:[current,'b7c5fcd7779cc1b00979ef12ff012ad55fcc24a8',base],changed:['aktual-sync/catalog.json','aktual-v10-edge/deploy.mjs','.github/workflows/aktual-v10.yml']}
test('only one 100% current version accepted',()=>assert.equal(soleVersion([{version_id:live,percentage:100}]),live))
test('gradual or unknown version prohibited',()=>{
 assert.throws(()=>soleVersion([{version_id:live,percentage:80},{version_id:live,percentage:20}]))
 assert.throws(()=>soleVersion([{version_id:'invalid',percentage:100}]))
})
test('metadata must match exact version and audited release stamp',()=>{
 assert.equal(stampedSha({id:live,annotations:{'workers/message':'Aktual V10 '+base}},live),base)
 for(const version of [{id:live,annotations:{}},{id:'other',annotations:{'workers/message':'Aktual V10 '+base}},{id:live,annotations:{'workers/message':'other '+base}}])assert.throws(()=>stampedSha(version,live))
})
test('valid branch tip, checkout, first-parent and scoped paths',()=>assert.doesNotThrow(()=>validateBaseline(good)))
test('checkout race, repeated run, unrelated changes and unrelated ancestry fail',()=>{
 for(const bad of [{checkout:base},{branchTip:base},{base:current},{firstParents:[current]},{changed:['apps/portal/index.html']},{changed:['aktual-sync/catalog.json']},{changed:[]}])assert.throws(()=>validateBaseline({...good,...bad}))
})

test('git transport accepts exact branch ref only',()=>{
 const ref='refs/heads/isolated/aktual-v10-edge'
 assert.equal(parseBranchTip(current+'\t'+ref,ref),current)
 for(const x of ['',current+'\trefs/heads/main',base+'\t'+ref+'\n'+current+'\t'+ref])assert.throws(()=>parseBranchTip(x,ref))
})

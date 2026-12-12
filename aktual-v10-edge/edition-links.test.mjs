import assert from 'node:assert/strict'
import {editionLinks} from './opinion.js'
import stories from './editorial.json' with {type:'json'}
for(const country of new Set(stories.map(s=>s.country))){
 const expected=stories.filter(a=>a.country===country).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5)
 assert.deepEqual([...editionLinks(country).matchAll(/href="([^"]+)"/g)].map(m=>m[1]),expected.map(a=>a.url))
}
assert.equal(editionLinks('italija'),'')
assert.equal(editionLinks('__proto__'),'')

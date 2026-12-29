import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderRssItems,insertRssItems} from './rss-feed.mjs'
const host='https://gnk-asg.hr'
const a={title:'A & B <test>',description:'Opis: "citat" & tekst <x> — hrvatski',section:'Znanost & tehnologija',url:'/aktual/vijesti/test-abc123/',date:'2026-12-20T08:00:00Z',images:[{path:'/aktual/slike/abc.webp'}]}
const old={...a,url:'/aktual/vijesti/stara-def456/',description:undefined}
const entries=renderRssItems([a,old],host)
assert.match(entries,/<title>A &amp; B &lt;test&gt;<\/title>/)
assert.match(entries,/<description>Opis: &quot;citat&quot; &amp; tekst &lt;x&gt; — hrvatski<\/description>/)
assert.match(entries,/<category>Znanost &amp; tehnologija<\/category>/)
assert.match(entries,/<guid isPermaLink="true">https:\/\/gnk-asg\.hr\/aktual\/vijesti\/test-abc123\/<\/guid>/)
assert.equal((entries.match(/<description>/g)||[]).length,1)
const empty='<rss><channel><title>Aktual Media</title></channel></rss>'
const archived=empty.replace('</channel>','<item><title>Arhiva</title></item></channel>')
assert.equal(insertRssItems(empty,entries),empty.replace('</channel>',entries+'</channel>'))
assert.equal(insertRssItems(archived,entries),archived.replace('<item>',entries+'<item>'))
assert.equal(insertRssItems(empty,''),empty)
assert.equal((renderRssItems(Array.from({length:101},(_,i)=>({...a,url:'/aktual/vijesti/test-'+i+'/'})),host).match(/<item>/g)||[]).length,100)
const base=readFileSync(new URL('./assets/api-rss-central',import.meta.url),'utf8')
assert.equal((base.match(/<link>https:\/\/gnk-asg\.hr\/aktual\/<\/link>/g)||[]).length,2)
assert.ok(insertRssItems(base,entries).includes(entries+'</channel>'))
console.log('RSS: 11 assertions passed; archived items preserved, no invented summary, empty channel supported.')

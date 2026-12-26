import test from 'node:test'
import assert from 'node:assert/strict'
import {topicOf,archiveGroups,articleDescription,relatedStories} from './article-topics.mjs'
import {branding} from './branding.js'
import stories from './editorial.json' with {type:'json'}
const now=Date.parse('2026-12-26T17:00:00Z')
const row=(id,data={})=>({url:'/aktual/analize/test-'+id+'/',title:'Aktual TV '+id,section:'Tehnologija',country:'hrvatska',
 lang:'hr',date:'2026-12-20T12:00:00Z',images:[{path:'/aktual/slike/1.webp'}],...data})
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
test('project names are exact and distinguished from a football club or another bank',()=>{
 assert.equal(topicOf('GNK Dinamo – nogomet'),undefined)
 assert.equal(topicOf('Dinamo Ltd. bez prefiksa'),undefined)
 assert.equal(topicOf('GNK Dinamo Ltd. u SAD-u').id,'gnk-dinamo-ltd')
 assert.equal(topicOf('Nermina Sefića').id,'nermin-sefic')
 assert.equal(topicOf('Adria Banka Srbije').id,'adria-bank')
 assert.equal(topicOf('Bank of England'),undefined)
 assert.equal(topicOf('Adria Aktual TV i Aktual Radio').id,'aktual-tv')
 assert.equal(topicOf('GNK ASG Limited Edition').id,'limited-edition')
})
test('metadata does not turn network signatures into subjects',()=>{
 const b=branding({...row(1),title:'Adria Bank i ISO 20022',keywords:'Adria Bank i ISO 20022, ISO 20022, nepovezano',section:'Financije',
  tags:['#GNKASG','#NerminSefić','#NerminSefic','#USA','#AktualMedia','#AdriaBank','#ADRIABANK','#ISO20022','#Financije']})
 assert.deepEqual(b.subject,['#AdriaBank','#ISO20022','#Financije'])
 assert.deepEqual(b.terms,['Adria Bank','Financije','ISO 20022'])
 assert(b.identity.includes('#GNKASG'))
 assert(branding({...row(1),title:'GNK ASG u Zagrebu'}).subject.includes('#GNKASG'))
})
test('malformed, empty and repeated tags do not leak into article tags',()=>{
 const b=branding({...row(1),tags:['#','#a b','#<x>','#Test','#test','#TEST','#Aaa','#Bbb','#Ccc','#Ddd','#Eee']})
 assert.equal(b.subject.length,6)
 assert.equal(b.subject.filter(t=>/^#test$/i.test(t)).length,1)
 assert(!b.subject.join('').includes('<'))
})
test('editorial descriptions survive and automatic cuts respect words and surrogate pairs',()=>{
 const body='stvarni tekst '.repeat(11)+'riječ😀 još nešto duže'
 const automatic=articleDescription({description:body.slice(0,160),body})
 assert(automatic.endsWith('…') && !automatic.includes('�') && automatic.isWellFormed())
 assert.equal(articleDescription({body,description:'Kratak urednički uvod.'}),'Kratak urednički uvod.')
 assert.equal(articleDescription({body:'Kratko.'}),'Kratko.')
 assert.equal(articleDescription({body,subtitle:'Kratak podnaslov'}),'Kratak podnaslov')
})
test('related links prefer local and same language, cap at three, never repeat',()=>{
 const current=row(1)
 const items=[current,row(2,{country:'bih'}),row(3,{lang:'en'}),row(4),row(4),row(5,{section:'Kultura'}),row(6,{title:'Aktual Radio'}),row(7,{country:'sad'})]
 assert.deepEqual(relatedStories(current,items,now).map(x=>x.url),[row(4).url,row(5).url,row(2).url])
 assert.equal(items.length,8)
})
test('ordinary stories use the local section, not unrelated projects',()=>{
 const a=row(1,{title:'Čipovi'})
 assert.deepEqual(relatedStories(a,[row(2),row(3,{title:'Procesori'})],now).map(x=>x.url),[row(3).url])
})
test('archive and article cards exclude future, hidden, invalid and offsite records',()=>{
 const rows=[row(2,{hidden:true}),row(3,{date:'2027-01-01'}),row(4,{date:'bad'}),row(5,{url:'https://example.org/a'}),row(6,{url:'/aktual/analize/../'})]
 assert.equal(archiveGroups(rows,escape,now),'')
 assert.deepEqual(relatedStories(row(1),rows,now),[])
})
test('one visible link per URL, real count, stable fragment and escaped label',()=>{
 const html=archiveGroups([row(1),row(1),row(2,{title:'Aktual TV <script> & "test"'})],escape,now)
 assert.equal(html.match(/<li>/g).length,2)
 assert(html.includes('Urednički tekstovi · 2') && html.includes('href="#tema-aktual-tv"') && html.includes('id="tema-aktual-tv"'))
 assert(!html.includes('<script>')&&html.includes('&lt;script> &amp; &quot;test&quot;'))
})
test('all shipped editorial URLs survive grouping',()=>{
 const html=archiveGroups(stories,escape,now)
 assert.equal(html.match(/<li>/g).length,stories.length)
 for(const a of stories)assert(html.includes('href="'+a.url+'"'))
})
test('a comma in a fallback headline is not an editorial keyword list',()=>{
 const title='Naslov, drugi dio'
 assert.deepEqual(branding({...row(1),title,keywords:title}).terms,['Tehnologija'])
})
test('visible subject does not duplicate signature when accents differ',()=>{
 const brand=branding({...row(1),title:'Intervju s Nerminom Sefićem'})
 assert(brand.subject.includes('#NerminSefić')&&!brand.identity.includes('#NerminSefic'))
})
test('legacy opinions keep original headlines, bylines, dates and canonicals',async()=>{
 const {render}=await import('./opinion.js')
 for(const record of stories){
  const res=render(record.url,{})
  const html=await res.text()
  assert.equal(res.status,200)
  assert.equal(html.split('rel="canonical"').length,2)
  assert(html.includes('rel="canonical" href="https://gnk-asg.hr'+record.url+'"'))
  const schema=JSON.parse(html.match(/type="application\/ld\+json">(.+?)<\/script>/)[1])
  assert.equal(schema.headline,record.title)
  assert.equal(schema.datePublished,record.date)
  assert.equal(schema.author.name,record.author?.name||'Aktual Media')
  assert(!html.includes('property="article:tag" content="#USA"'))
 }
})

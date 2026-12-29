import test from 'node:test';
import assert from 'node:assert/strict';
import {centralRss,regionalBriefing,collectRadioRegionalBriefing} from './radio-regional-briefing.mjs';
const now=Date.parse('2026-12-29T10:00:00Z');
const a={title:'Republika Srpska u novembru zabilježila 33.339 turističkih dolazaka i 85.152 noćenja',link:'https://gnk-asg.hr/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/',date:'Mon, 28 Dec 2026 10:23:15 GMT'};
const b={title:'Robna razmjena Republike Srpske dosegla 6,45 milijardi eura: uvoz raste brže od izvoza',link:'https://gnk-asg.hr/aktual/analize/robna-razmjena-republike-srpske-dosegla-6-45-milijardi-eura-uvoz-raste-b-1bec15458642/',date:'Mon, 28 Dec 2026 10:23:14 GMT'};
const cityFixture={country:'bih',lastRun:now,lastSuccess:now,sourcesOk:1,stats:[{language:'bs',ok:true,lastSuccess:now}],items:[{country:'bih',city:'banja-luka',image:null,sourceId:'https://www.banjaluka.rs.ba/feed/',cityScope:'official-city',language:'bs',category:'biznis',link:'https://www.banjaluka.rs.ba/test',sourceUrl:'https://www.banjaluka.rs.ba',date:new Date(now).toISOString(),title:'External headline, do not speak',description:'DO NOT COPY'}]};
test('same canonical own headlines, language, regional scope, stable order and no live claim',()=>{
 const r=regionalBriefing([b,a,a],cityFixture,now);assert.equal(r.own.length,2);assert.equal(r.own[0].link,a.link);assert(r.own.every(x=>x.scope==='bih-regional'&&x.lang==='bs'));assert.equal(r.sharedLiveAudio,false);assert.equal(r.status,'ready-for-speech-review');
});
test('reject offhost, trackers, unreviewed headline mutation, markup and unapproved paths',()=>{
 assert.equal(regionalBriefing([{...a,link:a.link.replace('gnk-asg.hr','else.test')},{...a,link:a.link+'?tracking=1'},{...a,title:'<script>unsafe</script>'},{...a,title:'Different title'},{...a,link:'https://gnk-asg.hr/aktual/unknown/'}],null,now).own.length,0);
});
test('future/stale/malformed/disputed headline dates fail closed',()=>{
 assert.equal(regionalBriefing([{...a,date:'bad'},{...a,date:new Date(now+10000).toISOString()},{...a,date:new Date(now-8*864e5).toISOString()}],null,now).own.length,0);
 assert.equal(regionalBriefing([a,{...a,date:new Date(now-1).toISOString()}],null,now).own.length,0);
});
test('city sources preserve owner review gate, never spoken external copy',()=>{
 const r=regionalBriefing([],cityFixture,now);assert.equal(r.city.status,'review-pending');assert.equal(r.city.links.length,0);assert(!JSON.stringify(r).includes('External headline'));assert(!JSON.stringify(r).includes('DO NOT COPY'));
 assert.equal(regionalBriefing([],{...cityFixture,lastSuccess:now-601000},now).city.status,'stale');
 assert.equal(regionalBriefing([],null,now).city.status,'unavailable');
});
test('only fixed existing source and existing sync route, failures no fallback fabrication',async()=>{
 const calls=[];const readOwnRss=async url=>{calls.push(url);return {url,items:[a,b]}};
 const sync={fetch:async url=>{calls.push(url);return new Response(JSON.stringify(cityFixture))}};
 const r=await collectRadioRegionalBriefing({readOwnRss,sync,now});
 assert.deepEqual(calls.sort(),[centralRss,'https://gnk-asg.hr/aktual/api/sync/news/bih'].sort());assert.equal(r.own.length,2);
 assert.equal((await collectRadioRegionalBriefing({readOwnRss:async()=>({url:'https://else.test',items:[a]}),sync,now})).own.length,0);
 assert.equal((await collectRadioRegionalBriefing({readOwnRss:async()=>{throw Error('offline')},sync,now})).own.length,0);
});

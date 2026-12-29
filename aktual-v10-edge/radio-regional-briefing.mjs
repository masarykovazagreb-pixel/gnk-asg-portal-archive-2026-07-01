// Candidate-only bridge from existing Aktual editorial metadata to the Radio News speech queue.
// No external text, audio, publishing, streaming, new host or route is created.
import {fetchCitySources,localSourceListing} from './city-editions.mjs';
export const centralRss='https://gnk-asg.hr/aktual/api/rss/central';
const approvedOwn=Object.freeze({
 '/aktual/analize/republika-srpska-u-novembru-zabiljezila-33-339-turistickih-dolazaka-i-85-d7e91d5d4fd0/':'Republika Srpska u novembru zabilježila 33.339 turističkih dolazaka i 85.152 noćenja',
 '/aktual/analize/robna-razmjena-republike-srpske-dosegla-6-45-milijardi-eura-uvoz-raste-b-1bec15458642/':'Robna razmjena Republike Srpske dosegla 6,45 milijardi eura: uvoz raste brže od izvoza',
 '/aktual/analize/instant-placanja-u-bih-345-896-transakcija-u-novembru-ali-hoce-li-firme-820759dd7ded/':'Instant plaćanja u BiH: 345.896 transakcija u novembru, ali hoće li firme brže naplaćivati fakture?'
});
const maxAge=7*864e5;
function canonical(value){
 try{const u=new URL(value);return u.origin==='https://gnk-asg.hr'&&!u.username&&!u.password&&!u.search&&!u.hash&&Object.hasOwn(approvedOwn,u.pathname)?u:null}catch{return null}
}
export function regionalBriefing(rows,syncData,now=Date.now()){
 const disputed=new Set(), accepted=new Map();
 for(const r of Array.isArray(rows)?rows:[]){
  const link=canonical(r?.link),date=Date.parse(r?.date);
  if(!link||!Number.isFinite(date)||date>now||date<now-maxAge||r.title!==approvedOwn[link.pathname])continue;
  const previous=accepted.get(link.href);
  if(previous&&previous.date!==new Date(date).toISOString()){disputed.add(link.href);continue}
  accepted.set(link.href,Object.freeze({scope:'bih-regional',lang:'bs',source:'Aktual Media',link:link.href,date:new Date(date).toISOString(),ageMinutes:Math.floor((now-date)/60000),text:'Regionalne vijesti iz Bosne i Hercegovine i Republike Srpske. Aktual Media: '+r.title}));
 }
 const own=[...accepted.values()].filter(x=>!disputed.has(x.link)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
 // Candidate's own review/rights, publisher, freshness and category gates remain the only authority.
 // The returned city listing never supplies a third-party headline, description, body or image to TTS.
 const city=localSourceListing(syncData,now);
 return {scope:'bih-regional',lang:'bs',status:own.length?'ready-for-speech-review':'no-reviewed-own-headlines',own,city:{scope:'banja-luka',status:city.status,links:city.items},sharedLiveAudio:false};
}
// The existing worker/server supplies a same-origin parser callback for its CENTRAL feed;
// do not expose this function as an unauthenticated arbitrary-URL fetcher.
export async function collectRadioRegionalBriefing({readOwnRss,sync,now=Date.now()}={}){
 if(typeof readOwnRss!=='function')return regionalBriefing([],null,now);
 const [rss,data]=await Promise.all([Promise.resolve().then(()=>readOwnRss(centralRss)).catch(()=>null),fetchCitySources(sync)]);
 if(!rss||rss.url!==centralRss||!Array.isArray(rss.items))return regionalBriefing([],data,now);
 return regionalBriefing(rss.items,data,now);
}

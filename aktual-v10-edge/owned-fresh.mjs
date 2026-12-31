const host='https://gnk-asg.hr',limitRows=100,age=86400000;
const canon=/^\/aktual\/(?:vijesti|analize)\/[a-z\d-]+-[a-f\d]{12}\/$/;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const langNorm=x=>String(x||'').toLowerCase().replace(/^srp$/,'sr');
const validLang=x=>/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(x);
const titleOk=x=>typeof x==='string'&&x.trim()&&x.length<=400&&!/[\x00-\x1f<>]/.test(x);
const compare=(a,b)=>b._at-a._at||(a.link<b.link?-1:a.link>b.link?1:0);
function token(country,lang,r){return btoa(encodeURIComponent(JSON.stringify([country,lang,r._at,r.link]))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function untoken(v,country,lang,now){try{if(!/^[A-Za-z0-9_-]{1,700}$/.test(v))return null;const t=JSON.parse(decodeURIComponent(atob(v.replace(/-/g,'+').replace(/_/g,'/'))));if(!Array.isArray(t)||t.length!==4||t[0]!==country||t[1]!==lang||!Number.isSafeInteger(t[2])||t[2]>now||typeof t[3]!=='string'||!t[3].startsWith(host)||!canon.test(t[3].slice(host.length)))return null;return {_at:t[2],link:t[3]}}catch{return null}}
export function selectOwnedFresh(list,registry,country,requestedLang='all',now=Date.now()){
 if(!Object.hasOwn(registry,country)||!Array.isArray(list))return null;
 const lang=langNorm(requestedLang);if(lang!=='all'&&!validLang(lang))return null;
 const seen=new Set(),out=[];
 for(const a of list.slice(0,limitRows)){
  if(!a||a.country!==country||!canon.test(a.url||'')||!titleOk(a.title))continue;
  const at=Date.parse(a.date),l=langNorm(a.lang),link=host+a.url;
  if(!Number.isFinite(at)||at>now||now-at>=age||!validLang(l)||lang!=='all'&&l!==lang||seen.has(link))continue;
  seen.add(link);out.push({_at:at,id:a.url,title:a.title,link,date:new Date(at).toISOString(),sourceId:'aktual-media',sourceName:'Aktual Media',sourceUrl:host+'/aktual/',language:l,country,countryCode:registry[country].code,category:[a.type,a.section].filter(Boolean).join(' · ')});
 }
 return out.sort(compare);
}
export function ownedFreshResponse(list,registry,q,{rss=false,now=Date.now()}={}){
 const country=q.get('country')||'',lang=langNorm(q.get('lang')||'all'),checkedAt=new Date(now).toISOString();
 const h={'cache-control':'no-store','x-content-type-options':'nosniff', 'access-control-allow-origin':'*'};
 const json=(d,status=200)=>Response.json(d,{status,headers:h});
 const items=selectOwnedFresh(list,registry,country,lang,now);if(!items)return json({error:'Unknown edition or language',status:'invalid-request',items:[],liveBroadcast:false},400);
 const href=host+'/aktual/api/rss/edition?country='+encodeURIComponent(country)+(lang==='all'?'':'&lang='+encodeURIComponent(lang));
 if(rss){const xml='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>'+esc('Aktual Media · '+registry[country].name)+'</title><link>'+esc(href)+'</link><description>Fresh own published articles in this verified edition.</description>'+items.map(x=>'<item><title>'+esc(x.title)+'</title><link>'+esc(x.link)+'</link><guid isPermaLink="true">'+esc(x.link)+'</guid><pubDate>'+new Date(x.date).toUTCString()+'</pubDate><dc:language>'+esc(x.language)+'</dc:language></item>').join('')+'</channel></rss>';return new Response(xml,{headers:{...h,'content-type':'application/rss+xml; charset=utf-8'}})}
 const v=q.get('cursor'),cursor=v?untoken(v,country,lang,now):null;if(v&&!cursor)return json({error:'Invalid cursor',status:'cursor-invalid',resetRequired:true,items:[],liveBroadcast:false},400);
 const rawLimit=q.get('limit'),n=rawLimit===null?10:Number(rawLimit);if(!Number.isInteger(n)||n<1||n>10)return json({error:'Limit must be 1–10',status:'invalid-request',items:[],liveBroadcast:false},400);
 const rows=cursor?items.filter(x=>compare(x,cursor)>0):items,page=rows.slice(0,n),hasMore=rows.length>n;
 return json({country,lang,nativeLanguage:langNorm(registry[country].lang),checkedAt,status:page.length?'fresh-owned-articles':'no-fresh-owned-articles',source:'same-own-central-editorial-store',sourceLimit:limitRows,windowHours:24,items:page.map(({_at,...x})=>x),hasMore,nextCursor:hasMore?token(country,lang,page.at(-1)):null,liveBroadcast:false});
}

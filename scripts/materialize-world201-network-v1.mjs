#!/usr/bin/env node
// WORLD201 crosslinks and international source fallback. No recursive RSS,
// copied article bodies, publication claims or changes to canonical metadata.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {safeUrl} from './lib/aktual-world-feed-http-v1.mjs';
import {sourceBot,deskBot} from '../apps/agents/world201/coordinator-v1.mjs';
const START='<!-- WORLD201-NETWORK:START -->',END='<!-- WORLD201-NETWORK:END -->';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slugOk=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const registry=JSON.parse(fs.readFileSync('apps/portal/data/world-countries-v1.json','utf8'));
const countries=[...registry.countries].sort((a,b)=>a.slug.localeCompare(b.slug,'en'));
assert.equal(countries.length,201);assert.equal(new Set(countries.map(c=>c.slug)).size,201);assert.ok(countries.every(c=>slugOk(c.slug)));
const map=new Map(countries.map(c=>[c.slug,c]));
const plans=countries.map((c,i)=>{
 const external=new Set((c.sourcesList||[]).map(s=>safeUrl(s.rss)).filter(Boolean));
 const count=Math.max(5,15-external.size);
 const peers=new Set([countries[(i+1)%201].slug,countries[(i+200)%201].slug]);
 const rest=Array.from({length:200},(_,j)=>countries[(i+j+1)%201]);
 for(const x of rest.filter(x=>x.region===c.region).slice(0,Math.floor(count/2)))if(peers.size<count)peers.add(x.slug);
 for(const x of rest.filter(x=>x.region!==c.region).concat(rest))if(peers.size<count)peers.add(x.slug);
 return {slug:c.slug,externalFeeds:external.size,peers:[...peers],combinedInputs:external.size+peers.size};
});
const planMap=new Map(plans.map(p=>[p.slug,p]));
for(const p of plans){assert.ok(p.combinedInputs>=15);assert.ok(!p.peers.includes(p.slug));assert.equal(new Set(p.peers).size,p.peers.length);}
const visited=new Set(),pending=[plans[0].slug];
while(pending.length){const s=pending.pop();if(visited.has(s))continue;visited.add(s);pending.push(...planMap.get(s).peers.filter(x=>planMap.get(x).peers.includes(s)));}
assert.equal(visited.size,201,'reciprocal ring must connect all editions');
const report={countries:201,configuredExternalFeeds:plans.reduce((n,p)=>n+p.externalFeeds,0),internalLinksPerLanguage:plans.reduce((n,p)=>n+p.peers.length,0),minimumCombinedInputs:Math.min(...plans.map(p=>p.combinedInputs)),external10:plans.filter(p=>p.externalFeeds>=10).length};
const identity=url=>{const u=new URL(url);u.search='';u.hash='';return u.href;};
function fresh(cache,s,now){
 const stamp=cache?.scopeUpdatedAt?cache.scopeUpdatedAt.countries?.[s]:cache?.updatedAt;
 const time=Date.parse(stamp);
 return Number.isFinite(time)&&now>=time&&now-time<86400000?sourceBot(cache?.countries?.[s],now,72):[];
}
function fallback(p,cache,now){
 const local=fresh(cache,p.slug,now),limit=Math.min(10,Math.max(0,10-deskBot(local,30).length));
 const seen=new Set(local.map(r=>identity(r.url))),out=[];
 const queues=p.peers.map(s=>({s,rows:deskBot(fresh(cache,s,now),30)}));
 while(out.length<limit&&queues.some(q=>q.rows.length))for(const q of queues){
  while(q.rows.length&&out.length<limit){const r=q.rows.shift(),key=identity(r.url);if(seen.has(key)||new URL(r.url).hostname.replace(/^www\./,'')==='gnk-asg.hr')continue;seen.add(key);out.push({...r,via:q.s});break;}
  if(out.length>=limit)break;
 }
 return out;
}
function render(html,p,cache,lang,now){
 const en=lang==='en',prefix=en?'/en/gnk-aktual/media/':'/gnk-aktual/media/';
 const link=s=>'<a href="'+prefix+s+'/">'+esc(en?map.get(s).nameEn:map.get(s).nameLocal)+'</a>';
 const rows=fallback(p,cache,now);
 const list=rows.map(r=>'<li><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer nofollow"><span translate="no">'+esc(r.title)+'</span></a> — '+esc(r.source)+' · '+(en?'via ':'preko ')+link(r.via)+' · <time datetime="'+esc(r.publishedAt)+'">'+esc(r.publishedAt.slice(0,10))+' UTC</time></li>').join('');
 const block=START+'\n<section class="am-section" aria-label="'+(en?'International edition network':'Mreža izdanja')+'"><h2>'+(en?'Related AKTUAL MEDIA editions':'Povezana izdanja AKTUAL MEDIA')+'</h2><p>'+(en?'Configured external feeds: ':'Konfigurirani vanjski feedovi: ')+p.externalFeeds+' · '+(en?'Internal editions: ':'Interna izdanja: ')+p.peers.length+'. '+(en?'Internal editions are not independent publishers. Feed availability is not guaranteed.':'Interna izdanja nisu neovisni izdavači. Dostupnost feedova nije zajamčena.')+'</p><ul>'+p.peers.map(s=>'<li>'+link(s)+'</li>').join('')+'</ul><p><a href="'+prefix+'">'+(en?'All 201 editions':'Svih 201 izdanja')+'</a></p>'+(list?'<h3>'+(en?'International source-linked headlines':'Međunarodni naslovi iz vanjskih izvora')+'</h3><p>'+(en?'Original-language headlines, not locally reported or independently verified articles.':'Naslovi na izvornom jeziku, nisu lokalno izvještavanje ni neovisno provjereni članci.')+'</p><ul>'+list+'</ul>':'')+'<p>#AktualMedia #AktualWorld #GNKASG</p></section>\n'+END;
 const n=html.split(START).length-1,m=html.split(END).length-1;
 if(n!==m||n>1)throw Error('Malformed network markers '+p.slug);
 if(n===1){const a=html.indexOf(START),b=html.indexOf(END);if(b<a)throw Error('Marker order');return {html:html.slice(0,a)+block+html.slice(b+END.length),fallback:rows.length};}
 assert.equal(html.split('</main>').length,2,'Unexpected main boundary '+p.slug);
 return {html:html.replace('</main>',()=>block+'\n</main>'),fallback:rows.length};
}
const args=process.argv.slice(2);
if(args.some(x=>!['--check','--plan','--self-test'].includes(x))||args.length>1)throw Error('Invalid arguments');
if(args.includes('--self-test')){
 const p=plans[0],peer=p.peers[0],stamp='2026-12-04T09:00:00Z',now=Date.parse('2026-12-04T10:00:00Z');
 const row={title:'<script>unsafe</script>',url:'https://publisher.org/news?a=1',source:'Publisher & co',publishedAt:stamp,body:'NO_BODY'};
 const cache={scopeUpdatedAt:{countries:{[peer]:stamp}},countries:{[peer]:[row,{...row,url:'https://publisher.org/news?a=2'},{...row,url:'javascript:alert(1)'},{...row,url:'https://gnk-asg.hr/news/'}]}};
 assert.equal(fallback(p,cache,now).length,1);assert.equal(fallback(p,cache,now+25*3600000).length,0);
 const old='<head><meta name="robots" content="noindex,follow"></head><main>keep https://aktualmedia.netlify.app/</main>';
 for(const lang of ['hr','en']){const a=render(old,p,cache,lang,now);assert.equal(a.fallback,1);assert.match(a.html,/&lt;script&gt;/);assert.doesNotMatch(a.html,/<script>|NO_BODY|javascript:|gnk-asg.hr\/news/);assert.equal(render(a.html,p,cache,lang,now).html,a.html);assert.equal(a.html.replace(/<!-- WORLD201-NETWORK:START -->[\s\S]*?<!-- WORLD201-NETWORK:END -->\n/,''),old);}
 console.log(JSON.stringify({...report,selfTest:'PASS'}));
}else if(args.includes('--plan'))console.log(JSON.stringify({...report,plans},null,2));
else{
 const file=process.env.AKTUAL_WORLD_CACHE_OUT||'apps/portal/data/aktual-world-headlines-v1.json';
 const cache=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
 if(cache&&cache.version!=='AKTUAL_WORLD_HEADLINE_CACHE_V1')throw Error('Invalid cache');
 const now=Date.now(),pages=plans.flatMap(p=>['hr','en'].map(lang=>{
 const root=lang==='hr'?(process.env.AKTUAL_HR_NETWORK_OUT||'apps/portal/gnk-aktual/media'):(process.env.AKTUAL_EN_OUT||'apps/portal/en/gnk-aktual/media');
 const file=path.join(root,p.slug,'index.html'),old=fs.readFileSync(file,'utf8');return {file,old,...render(old,p,cache,lang,now)};
 }));
 const changed=pages.filter(x=>x.old!==x.html);
 if(!args.includes('--check'))for(const x of changed)fs.writeFileSync(x.file,x.html);
 console.log(JSON.stringify({...report,pages:pages.length,changed:changed.length,fallbackLinks:pages.reduce((n,x)=>n+x.fallback,0),published:false}));
 if(args.includes('--check')&&changed.length)process.exitCode=1;
}

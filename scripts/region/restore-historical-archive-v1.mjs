#!/usr/bin/env node
// Review-only recovery from exact historical Git snapshots. No new dates, no
// overwrites of current records, no resurrection of privacy withdrawals.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {isWithdrawnItem} from '../../apps/region/engine/withdrawals.mjs';
import {buildChannel,CHANNELS} from '../../apps/region/engine/build.mjs';
const refs=['a77537232b9f308f77fcee3f7d7708956ac5eafb','786aa7a81d40391c364cfaa5f5d65a9d93452adc'];
const args=process.argv.slice(2);
assert.ok(args.length===1&&['--plan','--apply'].includes(args[0]),'Use --plan or --apply');
const apply=args[0]==='--apply';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:128*1024*1024});
for(const ref of refs)assert.equal(git('rev-parse',ref).trim(),ref);
const plans=[];
for(const channel of CHANNELS){
 const id=channel.id;
 assert.match(id,/^[a-z]+$/);
 const file='apps/region/data/'+id+'.json';
 const current=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.ok(Array.isArray(current.items));
 const bySlug=new Map(current.items.map(i=>[i.slug,i]));
 assert.equal(bySlug.size,current.items.length,'Duplicate current slug: '+id);
 const recovered=[],blocked={withdrawn:0,invalid:0,missingHistoricalHtml:0};
 for(const ref of refs){
  const old=JSON.parse(git('show',ref+':'+file));
  assert.ok(Array.isArray(old.items));
  const historicalPaths=new Set(git('ls-tree','-r','--name-only',ref,'--','apps/portal/kanal/'+id+'/clanak').trim().split('\n'));
  for(const item of old.items){
   if(bySlug.has(item.slug))continue;
   if(isWithdrawnItem(item)){blocked.withdrawn++;continue;}
   if(typeof item.slug!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(item.slug)||!item.title||!item.sourceName||!Number.isFinite(Date.parse(item.date))){blocked.invalid++;continue;}
   try{const u=new URL(item.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('URL');}catch{blocked.invalid++;continue;}
   const page='apps/portal/kanal/'+id+'/clanak/'+item.slug+'/index.html';
   if(!historicalPaths.has(page)){blocked.missingHistoricalHtml++;continue;}
   bySlug.set(item.slug,item);recovered.push(item);
  }
 }
 const items=[...bySlug.values()].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 for(const i of current.items)assert.deepEqual(bySlug.get(i.slug),i);
 plans.push({channel,file,current,items,recovered,blocked});
}
const summary=plans.map(p=>({channel:p.channel.id,before:p.current.items.length,after:p.items.length,recovered:p.recovered.length,blocked:p.blocked}));
console.log(JSON.stringify({mode:apply?'apply':'plan',refs,restoredCandidates:summary.reduce((n,p)=>n+p.recovered,0),channels:summary},null,2));
if(apply){
 for(const p of plans.filter(p=>p.recovered.length)){
  fs.writeFileSync(p.file,JSON.stringify({...p.current,items:p.items},null,2)+'\n');
  buildChannel(p.channel);
  const sitemap=fs.readFileSync('apps/portal/kanal/'+p.channel.id+'/sitemap.xml','utf8');
  for(const i of p.recovered){
   const route='apps/portal/kanal/'+p.channel.id+'/clanak/'+i.slug+'/index.html';
   assert.ok(fs.existsSync(route),route);
   assert.ok(sitemap.includes('/clanak/'+i.slug+'/'),route+' absent in sitemap');
  }
 }
 console.log('Restored article paths and channel sitemaps in review worktree; not deployed.');
}

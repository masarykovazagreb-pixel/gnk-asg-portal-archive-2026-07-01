#!/usr/bin/env node
// Review-only archive recovery. Original public paths and stored publication
// dates are retained. The current snapshot always wins; no rollbacks or fetches
// of external article content. Explicit withdrawal fingerprints remain binding.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isWithdrawnItem } from '../../apps/region/engine/withdrawals.mjs';
import { assertArchiveItem, mergeArchiveItems, readArchiveData, assertPreservesPublishedPages } from '../../apps/region/engine/archive-retention-v1.mjs';
const DATA='apps/region/data', SITE='apps/portal/kanal';
const channels=JSON.parse(fs.readFileSync('apps/region/channels.json','utf8')).channels;
const history=process.argv.slice(2);
if(!history.length||history.some(sha=>!/^[0-9a-f]{40}$/.test(sha))||new Set(history).size!==history.length)throw Error('Provide unique exact historical Git SHAs');
if(channels.length!==17||new Set(channels.map(c=>c.id)).size!==17||channels.some(c=>!/^[a-z]+$/.test(c.id)))throw Error('Unexpected region registry');
const git=(args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
for(const sha of history)if(git(['rev-parse',sha+'^{commit}']).trim()!==sha)throw Error('Not an exact available historical commit');
const plans=[],report=[];
for(const channel of channels){
 const id=channel.id,file=path.join(DATA,id+'.json'),dir=path.join(SITE,id);
 const current=readArchiveData(file,id),records=mergeArchiveItems(current.items,[]);
 const known=new Set(records.map(item=>item.slug)),restored=[];
 const seen=new Set(),stats={channel:id,current:records.length,candidates:0,restored:0,withdrawn:0,missingHistoricalHtml:0,invalidHistoricalMetadata:0};
 for(const sha of history){
  let historic;
  try{historic=JSON.parse(git(['show',sha+':'+file]));}catch(e){if(/does not exist in|exists on disk, but not in/.test(String(e.stderr)))continue;throw e;}
  if(historic.channel!==id||!Array.isArray(historic.items))throw Error('Invalid historical channel archive');
  const historicFiles=new Set(git(['ls-tree','-r','--name-only',sha,'--',dir+'/clanak']).trim().split('\n'));
  for(const item of historic.items){
   if(!item||known.has(item.slug)||seen.has(item.slug))continue;
   seen.add(item.slug);stats.candidates++;
   if(isWithdrawnItem(item)){stats.withdrawn++;continue;}
   try{assertArchiveItem(item)}catch{stats.invalidHistoricalMetadata++;continue;}
   const article=dir+'/clanak/'+item.slug+'/index.html';
   if(!historicFiles.has(article)){stats.missingHistoricalHtml++;continue;}
   const html=git(['show',sha+':'+article]);
   const head=html.split(/<\/head>/i)[0];
   const canonical=head.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
   const expected='https://gnk-asg.hr/kanal/'+id+'/clanak/'+item.slug+'/';
   if(canonical!==expected||/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*(?:noindex|none)/i.test(head)||
      !/<title>[^<]+<\/title>/i.test(head)||!/<meta\b[^>]*name=["']description["']/i.test(head)||
      !/<time datetime="\d{4}-\d{2}-\d{2}/.test(html)||!/<a[^>]+href="https?:\/\/[^"]+"[^>]*rel="external noopener nofollow"/.test(html)){
    stats.invalidHistoricalMetadata++;continue;
   }
   if(Date.parse(item.date)>Date.now()){stats.invalidHistoricalMetadata++;continue;}
   // Existing orphan HTML may be recovered, but never overwrite an existing page.
   if(fs.existsSync(article)){
    const existing=fs.readFileSync(article,'utf8');
    if(!existing.includes('href="'+expected+'"')){stats.invalidHistoricalMetadata++;continue;}
   }
   restored.push({item,article,html,sha});
   known.add(item.slug);
  }
 }
 const items=mergeArchiveItems(records,restored.map(r=>r.item));
 assertPreservesPublishedPages(dir,items);
 stats.restored=restored.length;stats.total=items.length;
 if(restored.length){
  const sitemap=path.join(dir,'sitemap.xml'),xml=fs.readFileSync(sitemap,'utf8');
  if(!xml.includes('http://www.sitemaps.org/schemas/sitemap/0.9')||xml.split('</urlset>').length!==2)throw Error('Unexpected sitemap format: '+id);
  const existingLocs=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
  const additions=[];
  for(const {item} of restored){
   const loc='https://gnk-asg.hr/kanal/'+id+'/clanak/'+item.slug+'/';
   if(!existingLocs.has(loc)){additions.push('  <url><loc>'+loc+'</loc><lastmod>'+item.date.slice(0,10)+'</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>');existingLocs.add(loc);}
  }
  if(existingLocs.size>50000)throw Error('Sitemap requires partitioning before recovery');
  plans.push({id,file,current,items,restored,sitemap,xml:xml.replace('</urlset>',additions.join('\n')+'\n</urlset>')});
 }
 report.push(stats);
}
// The complete candidate set is inspected before the first write.
for(const p of plans){
 for(const r of p.restored)if(!fs.existsSync(r.article)){fs.mkdirSync(path.dirname(r.article),{recursive:true});// Remove historical source-format trailing spaces only on newly restored files.
  // Keep the original article content, canonical URL and publication date.
  fs.writeFileSync(r.article,r.html.replace(/[ \t]+(?=\r?$)/gm,''));}
 fs.writeFileSync(p.file,JSON.stringify({...p.current,items:p.items},null,2)+'\n');
 fs.writeFileSync(p.sitemap,p.xml);
 for(const r of p.restored){
  if(!fs.existsSync(r.article)||!p.xml.includes('/clanak/'+r.item.slug+'/'))throw Error('Recovery postcondition failed');
 }
}
console.log(JSON.stringify({reviewOnly:true,history,channels:report,totalRestored:report.reduce((n,r)=>n+r.restored,0),totalRetained:report.reduce((n,r)=>n+r.total,0),published:false},null,2));

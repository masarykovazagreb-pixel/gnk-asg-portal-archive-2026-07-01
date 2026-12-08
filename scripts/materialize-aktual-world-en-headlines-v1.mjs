#!/usr/bin/env node
// Materialize attributed source links in EN editions, never original article claims.
// Preserve all existing markup except this single managed block.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {sourceBot,deskBot} from '../apps/agents/world201/coordinator-v1.mjs';

const START='<!-- AKTUAL-WORLD-EN-HEADLINES-V1:START -->';
const END='<!-- AKTUAL-WORLD-EN-HEADLINES-V1:END -->';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function updateHeadlineBlock(html,cache,slug,now=Date.now()){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!Number.isFinite(now))throw Error('Invalid scope or clock');
  const stamp=cache?.scopeUpdatedAt?cache.scopeUpdatedAt.countries?.[slug]:cache?.updatedAt;
  const time=Date.parse(stamp),age=now-time;
  const fresh=Number.isFinite(time)&&age>=0&&age<86400000;
  const rows=fresh?deskBot(sourceBot(cache?.countries?.[slug],now,72),30):[];
  const items=rows.map(row=>'<li><a href="'+esc(row.url)+'" target="_blank" rel="noopener noreferrer nofollow" referrerpolicy="no-referrer"><span translate="no">'+esc(row.title)+'</span></a> — <span translate="no">'+esc(row.source)+'</span> · <time datetime="'+esc(row.publishedAt)+'">'+esc(row.publishedAt.slice(0,10))+' UTC</time></li>').join('\n');
  const notice=rows.length?'Source snapshot: '+esc(new Date(time).toISOString())+'. Titles are in the original language; click the publisher for the full report.':'No recent source-linked headlines were available at the time of this build. Follow the original publishers in the source directory.';
  const block=START+'\n<section class="am-section" aria-label="External publisher headlines"><h2>Latest source-linked headlines</h2><p>'+notice+' These are external publisher headlines, not independently verified AKTUAL MEDIA articles.</p>'+(items?'<ul>'+items+'</ul>':'')+'</section>\n'+END;
  const starts=html.split(START).length-1,ends=html.split(END).length-1;
  if(starts!==ends||starts>1)throw Error('Unexpected headline markers: '+slug);
  if(starts===1){
    const from=html.indexOf(START),to=html.indexOf(END);
    if(to<from)throw Error('Invalid headline marker order: '+slug);
    return {html:html.slice(0,from)+block+html.slice(to+END.length),count:rows.length};
  }
  if(html.split('</main>').length!==2)throw Error('Unexpected main boundary: '+slug);
  return {html:html.replace('</main>',()=>block+'\n</main>'),count:rows.length};
}

function main(){
  const args=process.argv.slice(2);
  if(args.some((arg,i)=>arg!=='--country'&&arg!=='--check'&&args[i-1]!=='--country')||args.filter(x=>x==='--country').length>1||args.filter(x=>x==='--check').length>1)throw Error('Unknown arguments');
  const pos=args.indexOf('--country'),slug=pos===-1?null:args[pos+1];
  const check=args.includes('--check');
  const registry=JSON.parse(fs.readFileSync('apps/portal/data/world-countries-v1.json','utf8'));
  if(!Array.isArray(registry.countries)||registry.countries.length!==201||new Set(registry.countries.map(c=>c.slug)).size!==201||registry.countries.some(c=>!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug)))throw Error('Invalid country registry');
  if(pos!==-1&&(!slug||!registry.countries.some(c=>c.slug===slug)))throw Error('Unknown country');
  const cache=JSON.parse(fs.readFileSync(process.env.AKTUAL_WORLD_CACHE_OUT||'apps/portal/data/aktual-world-headlines-v1.json','utf8'));
  if(cache.version!=='AKTUAL_WORLD_HEADLINE_CACHE_V1'||!cache.countries||typeof cache.countries!=='object')throw Error('Invalid source cache');
  const now=Date.now(),out=process.env.AKTUAL_EN_OUT||'apps/portal/en/gnk-aktual/media';
  const pages=registry.countries.filter(c=>!slug||c.slug===slug).map(c=>{
    const file=path.join(out,c.slug,'index.html'),old=fs.readFileSync(file,'utf8');
    return {file,old,...updateHeadlineBlock(old,cache,c.slug,now)};
  });
  const changed=pages.filter(p=>p.html!==p.old);
  // All pages have been validated before the first write.
  if(!check)for(const p of changed)fs.writeFileSync(p.file,p.html);
  console.log(JSON.stringify({countryPages:pages.length,withHeadlines:pages.filter(p=>p.count>0).length,sourceLinks:pages.reduce((n,p)=>n+p.count,0),changed:changed.length,check,originalArticles:0,publication:false}));
  if(check&&changed.length)process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main();

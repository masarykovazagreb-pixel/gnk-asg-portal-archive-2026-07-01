#!/usr/bin/env node
// Materialize the exact external-link template addition without rewriting editorial,
// SEO, RSS, metadata or existing links. Run from repository root.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const registry=JSON.parse(readFileSync('apps/portal/data/world-countries-v1.json','utf8'));
const slugs=registry.countries.map(c=>c.slug);
if(slugs.length!==201 || new Set(slugs).size!==201 || slugs.some(s=>!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))) throw Error('Invalid country registry');
const href='https://aktualmedia.netlify.app/';
const hrLink='<p><a href="'+href+'" rel="external noopener noreferrer" target="_blank">AKTUAL MEDIA — dodatni portal ↗</a></p>';
const enLink='<p><a class="am-small-link" href="'+href+'" target="_blank" rel="external noopener noreferrer">Open additional AKTUAL MEDIA portal ↗</a></p>';
const enMarker='<ul class="am-source-grid">';
const hrPattern=/(<div class="section" data-external-station="v1">\s*<h2>Povezana stanica AKTUAL MEDIA<\/h2>\s*<p><a [^\n]+<\/a><\/p>)/g;
const pending=[];
for(const slug of slugs) for(const en of [false,true]){
 const path=join('apps/portal',en?'en':'','gnk-aktual','media',slug,'index.html');
 const old=readFileSync(path,'utf8');
 const link=en?enLink:hrLink;
 const occurrences=old.split(href).length-1;
 if(occurrences){
  if(occurrences!==1||!old.includes(link)) throw Error('Unexpected existing link: '+path);
  continue;
 }
 let updated;
 if(en){
  if(old.split(enMarker).length!==2)throw Error('Missing or duplicate EN marker: '+path);
  updated=old.replace(enMarker,link+'\n'+enMarker);
 }else{
  if([...old.matchAll(hrPattern)].length!==1)throw Error('Missing or duplicate HR marker: '+path);
  updated=old.replace(hrPattern,'$1\n    '+link);
 }
 if(updated.split(href).length!==2 || !updated.includes(link)) throw Error('Unexpected output: '+path);
 pending.push([path,updated]);
}
const apply=process.argv.includes('--apply');
const check=process.argv.includes('--check');
if(apply&&check)throw Error('Use either --apply or --check');
if(apply)for(const [path,html] of pending)writeFileSync(path,html);
console.log(JSON.stringify({countryPages:402,alreadyPresent:402-pending.length,changed:apply?pending.length:0,pending:apply?0:pending.length,mode:apply?'apply':check?'check':'dry-run'}));
if(check&&pending.length)process.exitCode=1;

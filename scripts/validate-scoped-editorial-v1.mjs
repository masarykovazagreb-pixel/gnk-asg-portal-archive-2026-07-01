import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isWithdrawnItem } from '../apps/region/engine/withdrawals.mjs';

const [base, merged] = process.argv.slice(2);
const sha = /^[a-f0-9]{40}$/;
if (!sha.test(base || '') || !sha.test(merged || '')) throw new Error('Exact reviewed revisions are required');
const run = (...args) => execFileSync('git', args, {encoding:'utf8',timeout:15000});
const added = run('diff','--diff-filter=A','--name-only','-z','--no-renames',base,merged).split('\0').filter(Boolean);
const prefix='apps/portal';
const content=added.filter(p=>/^apps\/portal\/(?:objave|komentari|analize|gnk-aktual\/kolumne|en\/publications|en\/commentary|en\/analyses|en\/gnk-aktual\/columns)\/[a-z0-9-]+\/index\.html$/.test(p));
if (!content.length || content.length>200) throw new Error('Missing scoped article additions');
const read = p => JSON.parse(fs.readFileSync(p,'utf8'));
const planDir=prefix+'/data/editorial-plan';
const manifest=read(planDir+'/manifest.json');
const holds=read(planDir+'/publication-holds.json');
if(!Array.isArray(manifest.packages)||!Array.isArray(holds.holds))throw new Error('Invalid private editorial hold registry');
const heldPackages=new Set(holds.holds.filter(x=>x.active===true||x.releaseAuthorized===false).map(x=>x.packageId));
const heldSlugs=new Set();
for(const pkg of manifest.packages){
 if(!heldPackages.has(pkg.id))continue;
 for(const f of pkg.files){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.json$/.test(f))throw new Error('Unexpected held-package file');
  const items=read(planDir+'/'+f);
  if(!Array.isArray(items))throw new Error('Unexpected held-package structure');
  for(const item of items) if(typeof item.slug==='string')heldSlugs.add(item.slug);
 }
}
const registry=read(prefix+'/data/editorial-registry.json');
const byPath=new Map(registry.items.map(x=>[x.path,x]));
const origin='https://gnk-asg.hr';
const images=new Set();
const openAsset=v=>{
 if(typeof v!=='string' || !v)throw new Error('Missing local editorial image');
 const u=new URL(v,origin);
 if(u.origin!==origin||u.username||u.password||!u.pathname.startsWith('/assets/')||/%2[fF]|%5[cC]|%00/.test(u.pathname))throw new Error('Image points outside approved local assets');
 const pathname=decodeURIComponent(u.pathname);
 if(!/^\/assets\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:webp|png|jpe?g|svg|avif)$/i.test(pathname)||pathname.split('/').some(v=>v==='..'||v==='.'))throw new Error('Unsupported asset path');
 // git tree, not mere presence on a runner.
 const tree=run('ls-tree',merged,'--',prefix+pathname).trim();
 if(!/^100644 blob [0-9a-f]{40}\t/.test(tree))throw new Error('Missing tracked image in the exact publication package: '+pathname);
 images.add(pathname);
};
const decode=v=>v.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
for(const p of content){
 const route=p.slice(prefix.length).replace(/index\.html$/,'');
 const entry=byPath.get(route);
 if(!entry||entry.url!==origin+route||entry.status!=='published'||entry.seoComplete!==true||!entry.slug||!entry.title||!entry.description)throw new Error('Missing vetted editorial metadata: '+route);
 if(heldSlugs.has(entry.slug)||isWithdrawnItem(entry))throw new Error('A held or withdrawn article cannot publish: '+route);
 if(entry.publishedAt && (!Number.isFinite(Date.parse(entry.publishedAt)) || Date.parse(entry.publishedAt)>Date.now()))throw new Error('A scheduled or invalid timestamp cannot publish: '+route);
 const page=fs.readFileSync(p,'utf8');
 if((page.match(/<h1(?:\s|>)/gi)||[]).length!==1||!/<article(?:\s|>)/i.test(page))throw new Error('Article requires a unique H1 and body: '+route);
 openAsset(entry.image);
 for(const img of page.matchAll(/<img\b[^>]*>/gi)){
  const src=img[0].match(/\bsrc\s*=\s*(["'])(.*?)\1/i)?.[2];
  const alt=img[0].match(/\balt\s*=\s*(["'])(.*?)\1/i)?.[2];
  if(!alt?.trim())throw new Error('Missing descriptive image text: '+route);
  if(!src)throw new Error('Missing image address: '+route);
  openAsset(decode(src));
 }
}
console.log(JSON.stringify({ok:true,checkedArticles:content.length,checkedImagePaths:images.size,heldPackages:heldPackages.size}));

const FIELDS=['slug','title','date','url','source','sourceName'];
const validSlug=s=>typeof s==='string'&&/^zagreb-[a-z0-9-]+$/.test(s);
const validRow=r=>r&&validSlug(r.slug)&&FIELDS.every(k=>typeof r[k]==='string'&&r[k].trim())&&Number.isFinite(Date.parse(r.date))&&/^https?:\/\//i.test(r.url);
const archival=r=>Object.fromEntries(FIELDS.map(k=>[k,r[k]]));
const unique=items=>{const out=new Map();for(const r of items){if(!validSlug(r?.slug)||out.has(r.slug))throw Error('invalid/duplicate slug');out.set(r.slug,r)}return out};
// Stage a proposal only. The caller must reuse the existing parsePage and withdrawal
// registry, use lstat for canonical existing local pages, and run original archive
// validator plus full regional audit before a single atomic status/data publication.
export function planDisplacedZagreb({before,after,archive,isWithdrawn,readExistingPage,parsePage}){
 if(archive?.version!==1||archive.channel!=='zagreb'||!Array.isArray(before)||!Array.isArray(after)||!Array.isArray(archive.items))throw Error('invalid archive input');
 if(typeof isWithdrawn!=='function'||typeof readExistingPage!=='function'||typeof parsePage!=='function')throw Error('missing verification dependencies');
 const old=unique(before),active=unique(after),stored=unique(archive.items);
 const result=[];
 for(const row of archive.items){
  if(!validRow(row)||Object.keys(row).length!==FIELDS.length||active.has(row.slug)||isWithdrawn(row))throw Error('existing archive requires review');
  result.push(archival(row));
 }
 for(const [slug,record] of old){
  if(active.has(slug))continue;
  if(stored.has(slug)||!validRow(record)||isWithdrawn(record))throw Error('displaced record requires review');
  const html=readExistingPage(slug);
  if(typeof html!=='string'||!html.includes('<link rel="canonical" href="https://gnk-asg.hr/kanal/zagreb/clanak/'+slug+'/">'))throw Error('missing canonical source page');
  // Do not register explicitly hidden content, even if a stale canonical page survives.
  const blocked=[...html.matchAll(/<meta\b[^>]*>/gi)].some(([meta])=>/\b(?:name|http-equiv)\s*=\s*["'](?:robots|googlebot|bingbot|x-robots-tag)["']/i.test(meta)&&/\bcontent\s*=\s*["'][^"']*\b(?:noindex|noarchive|none)\b/i.test(meta));
  if(blocked)throw Error('existing canonical page explicitly excluded from discovery');
  const parsed=parsePage(html,slug)?.item;
  if(!validRow(parsed)||FIELDS.some(k=>parsed[k]!==record[k])||isWithdrawn(parsed))throw Error('archive row does not match verified published source');
  result.push(archival(parsed));
 }
 return {...archive,items:result};
}
import { readFileSync,writeFileSync,lstatSync,renameSync,unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
export function readValidatedZagrebArchive(path,isWithdrawn){
 if(!lstatSync(path).isFile()||typeof isWithdrawn!=='function')throw Error('invalid Zagreb archive file');
 const data=JSON.parse(readFileSync(path,'utf8'));
 if(data?.version!==1||data.channel!=='zagreb'||!Array.isArray(data.items)||!data.items.length)throw Error('invalid Zagreb archive schema');
 unique(data.items);
 if(data.items.some(r=>!validRow(r)||Object.keys(r).length!==FIELDS.length||isWithdrawn(r)))throw Error('archive row requires review');
 return data;
}
// Git publication remains a single existing commit; local file replacement uses
// adjacent exclusive temporaries with rollback of archive if the active write fails.
export function writeArchiveAndActive(archivePath,archive,activePath,active,{rename=renameSync}={}){
 if(archivePath===activePath||!lstatSync(archivePath).isFile()||!lstatSync(activePath).isFile())throw Error('existing regular source records required');
 const ticket='.retention-'+randomUUID(),a=archivePath+ticket,b=activePath+ticket,backup=archivePath+ticket+'.rollback';
 const body=value=>JSON.stringify(value,null,2)+'\n';
 let archiveReplaced=false,completed=false,rollbackFailed=false;
 try{
  writeFileSync(a,body(archive),{flag:'wx',mode:0o600});
  writeFileSync(b,body(active),{flag:'wx',mode:0o600});
  writeFileSync(backup,readFileSync(archivePath),{flag:'wx',mode:0o600});
  rename(a,archivePath);archiveReplaced=true;
  rename(b,activePath);completed=true;
 }catch(error){
  if(archiveReplaced&&!completed){try{renameSync(backup,archivePath);}catch{rollbackFailed=true;throw Error('Archive rollback failed; backup retained, no publication permitted');}}
  throw error;
 }finally{for(const p of (rollbackFailed?[a,b]:[a,b,backup]))try{unlinkSync(p)}catch{}}
}

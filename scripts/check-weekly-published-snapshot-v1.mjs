import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const root=resolve(process.argv[2]||process.cwd(),'apps/portal/data');
const load=name=>JSON.parse(readFileSync(resolve(root,name),'utf8'));
const curation=load('aktual-weekly-curation.json');
const snapshot=load('aktual-weekly.json');
const day=curation?.issue_week;
if(!/^20\d{2}-\d{2}-\d{2}$/.test(day||'')
   ||!Number.isFinite(Date.parse(day))
   ||new Date(day).toISOString().slice(0,10)!==day
   ||new Date(day).getUTCDay()!==1
   ||snapshot?.issue_week!==day
   ||!Array.isArray(curation.items)||curation.items.length<8)
  throw new Error('Stored weekly edition has no matching published curation');
const digest=createHash('sha256').update(JSON.stringify(curation)).digest('hex');
if(snapshot.curation_digest!==digest)
  throw new Error('Stored weekly edition digest does not match approved curation');
if(!snapshot.sections||typeof snapshot.sections!=='object'||!Object.keys(snapshot.sections).length)
  throw new Error('Stored weekly edition has no materialized sections');
console.log(JSON.stringify({ok:true,stored_week:day,curation_items:curation.items.length,checks:'published-weekly-integrity'}));

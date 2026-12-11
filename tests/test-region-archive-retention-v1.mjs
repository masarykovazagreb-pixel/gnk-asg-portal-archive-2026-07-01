import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readArchiveData, mergeArchiveItems, assertPreservesPublishedPages } from '../apps/region/engine/archive-retention-v1.mjs';
const item=i=>({slug:'article-'+i,title:'Fixture '+i,date:'2026-11-01T10:00:00.000Z',url:'https://example.org/article/'+i});
test('retention never truncates at 420 or 5000 and preserves dates and slugs',()=>{
 const old=Array.from({length:5001},(_,i)=>item(i));
 const result=mergeArchiveItems(old,[{...item(0),date:'2026-12-11T00:00:00Z'},item(5001)]);
 assert.equal(result.length,5002);
 assert.deepEqual(result.find(x=>x.slug==='article-0'),old[0]);
 assert.throws(()=>mergeArchiveItems([item(0),item(0)],[]),/Duplicate/);
 assert.throws(()=>mergeArchiveItems([{...item(1),slug:'../x'}],[]),/Invalid/);
});
test('existing HTML cannot be removed by a missing or corrupt registry',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'archive-retention-'));
 try{
  const article=path.join(dir,'clanak','article-0');
  fs.mkdirSync(article,{recursive:true});fs.writeFileSync(path.join(article,'index.html'),'original');
  assert.throws(()=>assertPreservesPublishedPages(dir,[]),/refusing to remove 1/);
  assert.doesNotThrow(()=>assertPreservesPublishedPages(dir,[item(0)]));
  const file=path.join(dir,'archive.json');fs.writeFileSync(file,'{invalid');
  assert.throws(()=>readArchiveData(file,'test'));
  assert.equal(fs.readFileSync(path.join(article,'index.html'),'utf8'),'original');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

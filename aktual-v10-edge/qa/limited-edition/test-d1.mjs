import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Miniflare} from 'miniflare';
const modules=Object.fromEntries(['fixture-worker.mjs','ledger.mjs'].map(x=>[x,{type:'esm',contents:fs.readFileSync(new URL(x,import.meta.url),'utf8')}]));
const mf=new Miniflare({cf:false,workers:[{config:{name:'reservation-d1-synthetic',compatibilityDate:'2026-07-01',manifest:{mainModule:'fixture-worker.mjs',modules},env:{RESERVATIONS:{type:'d1',id:'reservation-synthetic-only'},FIXTURE_MODE:{type:'text',value:'synthetic-only'},FIXTURE_SECRET:{type:'text',value:'synthetic-local-only-key-not-production-2027'}}}}]});
const start=Date.now();
let passed=0;
function pass(name){ console.log('PASS',++passed,name); }
function review(i,email='person'+i+'@example.invalid',change={}) {
  const receipt='GNK-INBOX-20261224-QA-'+i.toString(16).toUpperCase().padStart(8,'0');
  return {receipt,corroborating_receipt:receipt,message_id:'<fixture-'+i+'@example.invalid>',
    received_at:new Date(Date.UTC(2026,11,24)+1000*i).toISOString(),subject:'APPLICATION FOR LIMITED EDITION 2027',
    envelope_from:email,header_from:email,reply_recipient:email,contact:email,
    source_record_readback_verified:true,eligibility_approved:true,adult_terms_confirmed:true,delivery_available:true,
    is_test:false,source_status:'PENDING_REVIEW',...change};
}
async function request(path,data={},extraHeaders={}) {
  const r=await mf.dispatchFetch('https://fixture.invalid/__fixture/'+path,{method:'POST',
    headers:{authorization:'Bearer offline-fixture','content-type':'application/json',...extraHeaders},body:JSON.stringify(data)});
  return {http:r.status,...await r.json()};
}
const ingest=async x=>(await request('review',x)).status;
const reserve=async x=>(await request('reserve',{receipt:x.receipt})).status;
async function count(n,closed=false){
  const r=await request('aggregate');
  assert.deepEqual(r,{http:200,allocated:n,capacity:1000,closed});
}
try {
  await mf.ready;
  const db=await mf.getD1Database('RESERVATIONS','reservation-d1-synthetic');
  assert.equal((await request('init')).status,'INITIALIZED'); await count(0); pass('local Miniflare/workerd actual D1 binding initialized');
  const unauth=await mf.dispatchFetch('https://fixture.invalid/__fixture/review',{method:'POST',body:'{}'});
  assert.equal(unauth.status,404); pass('synthetic HTTP fixture requires test-only authorization');
  assert.equal(await reserve(review(1)),'UNVERIFIED'); await count(0); pass('no reviewed receipt -> no reservation');
  for(const x of [review(1,undefined,{source_record_readback_verified:false}),review(2,undefined,{corroborating_receipt:'wrong'}),review(3,undefined,{message_id:'bad'}),review(4,undefined,{subject:'wrong'})])
    assert.equal(await ingest(x),'UNVERIFIED');
  pass('trusted matching receipt/message/subject and verified source are mandatory');
  for(const x of [review(1,undefined,{header_from:'other@example.invalid'}),review(2,undefined,{reply_recipient:'other@example.invalid'}),review(3,undefined,{envelope_from:'other@example.invalid'})])
    assert.equal(await ingest(x),'UNVERIFIED');
  pass('sender, envelope, reply and contact mismatch excluded');
  for(const x of [review(1,undefined,{eligibility_approved:false}),review(2,undefined,{delivery_available:false}),review(3,undefined,{adult_terms_confirmed:false}),review(4,undefined,{source_status:'INCOMPLETE'}),review(5,undefined,{received_at:'2026-12-24T00:00:00'})])
    assert.equal(await ingest(x),'UNVERIFIED');
  pass('review, eligibility, delivery, terms and timestamp required');
  for(const x of [review(1,undefined,{is_test:true}),review(2,undefined,{source_status:'QA_TEST'})]) {
    assert.equal(await ingest(x),'QA_EXCLUDED');assert.equal(await reserve(x),'UNVERIFIED');
  }
  await count(0);pass('QA never reaches reservation ledger');
  const a=review(1,' Person.One@EXAMPLE.INVALID '),b=review(2,'person.one@example.invalid');
  assert.equal(await ingest(a),'REVIEWED'); assert.equal(await ingest(a),'ALREADY_REVIEWED'); pass('review idempotency');
  assert.equal(await ingest(review(3,undefined,{message_id:a.message_id})),'CONFLICT');
  assert.equal(await ingest(review(4,undefined,{receipt:a.receipt,corroborating_receipt:a.receipt})),'CONFLICT');
  pass('message ID and conflicting original receipt deduplicated');
  assert.equal(await ingest(b),'REVIEWED'); assert.equal(await reserve(b),'WAITING_TURN');
  const results=await Promise.all(Array.from({length:24},()=>reserve(a)));
  assert.equal(results.filter(x=>x==='RESERVED').length,1); assert.equal(results.filter(x=>x==='ALREADY_RESERVED').length,23);
  await count(1);pass('24 simultaneous requests for one receipt allocate exactly one');
  assert.equal(await reserve(b),'DUPLICATE_PARTICIPANT');await count(1);
  pass('case/whitespace normalization deduplicates mailbox');
  const c=review(3),d=review(4);
  assert.equal(await ingest(d),'REVIEWED'); assert.equal(await ingest(c),'REVIEWED'); assert.equal(await reserve(d),'WAITING_TURN');
  assert.equal(await reserve(c),'RESERVED');assert.equal(await reserve(d),'RESERVED');await count(3);pass('oldest currently approved receipt wins even with reverse ingest');
  const snapshot=JSON.stringify(await db.batch([db.prepare('SELECT * FROM reviewed'),db.prepare('SELECT * FROM reservations')]));
  for(const value of [a.contact,a.receipt,a.message_id,c.contact,c.receipt,c.message_id]) assert(!snapshot.includes(value));
  pass('actual D1 rows contain pseudonyms only; aggregate anonymous');
  for(const path of ['init','review','reserve','aggregate']){
    const resp=await request(path,path==='review'?review(5):{receipt:a.receipt},{'x-fixture-wrong-key':'yes'});
    assert.equal(resp.http,500);
  }
  await count(3);pass('changed key fails closed');
  await assert.rejects(db.prepare('INSERT INTO reservations VALUES(?,?,?)').bind('a'.repeat(64),'b'.repeat(64),'test').run());await count(3);pass('database trigger rejects direct unverified insert');
  await db.prepare("CREATE TRIGGER test_fail_write BEFORE INSERT ON reservations BEGIN SELECT RAISE(ABORT,'synthetic write failure'); END").run();
  const e=review(5);assert.equal(await ingest(e),'REVIEWED');assert.equal((await request('reserve',{receipt:e.receipt})).http,500);
  await count(3);await db.prepare('DROP TRIGGER test_fail_write').run();
  assert.equal(await reserve(e),'RESERVED');await count(4);pass('rollback failed D1 write, retry exactly once');
  const all=Array.from({length:1011},(_,i)=>review(100+i));
  for(let i=0;i<all.length;i+=24){
     const result=await Promise.all(all.slice(i,i+24).map(ingest));
     assert(result.every(x=>x==='REVIEWED'),JSON.stringify(result));
  }
  // 4 existing + 991 = 995, each committed via the actual Worker D1 path.
  for(const x of all.slice(0,991)) assert.equal(await reserve(x),'RESERVED');
  await count(995);pass('995 verified synthetic reservations committed through D1 Worker');
  const pending=all.slice(991);
  // Force rollback when the 1000th would also close the campaign.
  await db.prepare("CREATE TRIGGER test_fail_close BEFORE UPDATE OF closed ON state WHEN NEW.closed=1 BEGIN SELECT RAISE(ABORT,'synthetic closure failure'); END").run();
  // First 4 ordered contenders can allocate in parallel attempts; the rest wait.
  let waiting=pending.slice(0,4);let changes=0;
  for(let attempt=0;attempt<12&&waiting.length;attempt++){
    const batch=await Promise.all(waiting.map(reserve));changes+=batch.filter(x=>x==='RESERVED').length;
    assert(batch.every(x=>['RESERVED','WAITING_TURN'].includes(x)));
    waiting=waiting.filter((_,i)=>batch[i]==='WAITING_TURN');
  }
  assert.equal(changes,4);assert.equal(waiting.length,0);await count(999);pass('999 remains open after 4 parallel ordered allocations');
  assert.equal((await request('reserve',{receipt:pending[4].receipt})).http,500);await count(999);
  await db.prepare('DROP TRIGGER test_fail_close').run();pass('failed closure rolls back 1000th reservation and closure flag');
  let contenders=pending.slice(4),out={};
  for(let attempt=0;attempt<12&&contenders.length;attempt++){
    const s=await Promise.all(contenders.map(reserve));
    assert(s.every(x=>['RESERVED','WAITING_TURN','CLOSED'].includes(x)),JSON.stringify(s));
    for(let i=0;i<contenders.length;i++) out[contenders[i].receipt]=s[i];
    contenders=contenders.filter((_,i)=>s[i]==='WAITING_TURN');
  }
  assert.equal(contenders.length,0);
  assert.equal(Object.values(out).filter(x=>x==='RESERVED').length,1);
  assert.equal(Object.values(out).filter(x=>x==='CLOSED').length,15);
  await count(1000,true);pass('16 concurrent near-cap contenders, exactly one winner, 15 closed, atomic 1000 cap');
  assert.equal(await reserve(pending[4]),'ALREADY_RESERVED');assert.equal(await reserve(pending[5]),'CLOSED');
  assert.equal(await ingest(review(2000)),'CLOSED');await count(1000,true);pass('idempotent winner and 1001st closed, new reviewed intake closed');
  await assert.rejects(db.prepare('UPDATE state SET closed=0').run());await count(1000,true);pass('database cannot reopen closed campaign accidentally');
  console.log(`ALL ${passed} D1 runtime scenarios passed in ${((Date.now()-start)/1000).toFixed(2)}s; actual production allocations 0 (synthetic isolated Miniflare)`);
} finally { await mf.dispose(); }

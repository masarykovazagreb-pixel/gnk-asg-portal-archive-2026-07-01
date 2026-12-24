// Node 24. Exact Mail Center inbound entrypoint with local SQLite-as-D1;
// cloudflare:email, delivery transport, and legacy sync are mocked. No network.
import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
registerHooks({
  resolve(specifier,context,next) {
    if (specifier === 'cloudflare:email') return {url:'mock:email',shortCircuit:true};
    if (/\/outbound-mail-transport-v1\.js$/.test(specifier)) return {url:'mock:transport',shortCircuit:true};
    if (/\/mail-sync-center-v1\.js$/.test(specifier)) return {url:'mock:sync',shortCircuit:true};
    return next(specifier,context);
  },
  load(url,context,next) {
    const mocks = {'mock:email':'export class EmailMessage {}',
      'mock:transport':'export async function sendBrandedEmail(env,payload){return env.EMAIL.send(payload)}',
      'mock:sync':'export async function recordMailSyncInbound(env,record){env.__sync.push(record)}'};
    if (Object.hasOwn(mocks,url)) return {format:'module',source:mocks[url],shortCircuit:true};
    return next(url,context);
  }
});
const {default:worker}=await import('../src/index.js');
const schema=readFileSync(new URL('../../gnk-asg-direct-operator/src/schema/limited-edition-applications-v1.sql',import.meta.url),'utf8');
const sender='registry-qa@example.test',recipient='info@gnk-asg.hr',subject='APPLICATION FOR LIMITED EDITION 2027';
const form=`Full name: Lana Testić\nContact email: ${sender}\nFull delivery address (street, house number): Testna ulica 9\nCity and postal code: Testgrad 00000\nCountry: Testland\nI confirm I am an adult and accept the published terms: YES`;
let serial=0,passed=0;
function makeHarness({mode='open',email=true,kv=true,failD1=false,failEmail=false,disabled=false,blocked=false}={}) {
  const sqlite=new DatabaseSync(':memory:');sqlite.exec(schema);
  let writes=0,reads=0,ai=0; const sends=[],forwards=[],sync=[],values=new Map();
  const db={prepare(sql){const stmt=sqlite.prepare(sql);let args=[];return {bind(...v){args=v;return this;},async run(){writes++;if(failD1)throw Error('synthetic unavailable');stmt.run(...args);return {success:true};},async first(){reads++;return stmt.get(...args)||null;}}}};
  const env={GNK_ASG_D1:db, LIMITED_EDITION_REGISTRATION_MODE:mode, LIMITED_EDITION_QA_SENDER:sender, AI_AUTO_REPLY_DISABLED:disabled?'1':'0', __sync:sync,
    MAIL_SECURITY_BLOCKED_SENDERS:blocked?sender:'', CONTACT_INTERNAL_RECIPIENTS:'internal@example.test',
    AI:{async run(){ai++;return {response:JSON.stringify({language:'en',body:'Hello. This synthetic question requires a review. Thank you and kind regards.'})}}}};
  if(kv)env.GNK_ASG_KV={async get(k){return values.get(k)??null;},async put(k,v){values.set(k,v);}};
  if(email)env.EMAIL={async send(payload){sends.push(payload);if(failEmail)throw Error('synthetic delivery error');return {messageId:'synthetic-send'};}};
  async function incoming({id=`<synthetic-${++serial}@example.test>`,body=form,from=sender,headerFrom=from,to=recipient,subj=subject,replyTo=from,auto='no',forgeReceipt, useCtx=false}={}){
    const msg={from,to,headers:new Headers({'message-id':id,subject:subj,from:`Test User <${headerFrom}>`,to,'reply-to':replyTo,'auto-submitted':auto,...(forgeReceipt?{'X-GNK-ASG-Receipt':forgeReceipt,'X-GNK-ASG-Reference':forgeReceipt}:{})}),
      raw:new ReadableStream({start(c){c.enqueue(new TextEncoder().encode(`Content-Type: text/plain; charset=utf-8\r\n\r\n${body}`));c.close();}}),
      async forward(address){forwards.push({id,address});}};
    if(useCtx){let work;await worker.email(msg,env,{waitUntil(p){work=p;}});assert.ok(work);await work;}else await worker.email(msg,env);
    return id;
  }
  return {incoming,env,sends,forwards,sync,values,recoverD1:()=>{failD1=false;},rows:()=>sqlite.prepare('SELECT * FROM limited_edition_applications_v1 ORDER BY rowid').all(),writes:()=>writes,reads:()=>reads,ai:()=>ai};
}
async function test(name,fn){await fn();passed++;console.log('PASS',name);}
await test('normal message is recorded before send; exact stored reference in acknowledgement, no extra write',async()=>{const h=makeHarness();await h.incoming({useCtx:true});assert.equal(h.rows().length,1);assert.equal(h.writes(),1);assert.equal(h.reads(),1);assert.equal(h.sends.length,1);assert.equal(h.forwards.length,2);assert.equal(h.sync.length,1);assert.equal(h.ai(),0);const row=h.rows()[0],p=h.sends[0];assert.equal(row.receipt,p.headers['X-GNK-ASG-Receipt']);assert.equal(row.receipt,p.headers['X-GNK-ASG-Reference']);assert.ok(p.text.includes(row.receipt));assert.match(p.text,/recorded in the register/);assert.match(p.text,/Hello Lana Testić/);assert.match(p.text,/Testna ulica 9/);assert.equal(row.reply_email,sender);assert.equal(p.to,sender);});
await test('third application from same sender registered despite existing two-reply rate cap',async()=>{const h=makeHarness();await h.incoming();await h.incoming();await h.incoming();assert.equal(h.rows().length,3);assert.equal(h.sends.length,2);assert.equal(h.forwards.length,6);assert.equal(h.sync.length,3);assert.equal(h.ai(),0);assert.ok([...h.values.values()].some(v=>v.includes('auto_reply_suppressed_rate_limit')));});
await test('no EMAIL binding still registers and forwards; no send',async()=>{const h=makeHarness({email:false});await h.incoming();assert.equal(h.rows().length,1);assert.equal(h.sends.length,0);assert.equal(h.forwards.length,2);assert.equal(h.sync.length,1);});
await test('no KV rate store still registers and forwards; no send',async()=>{const h=makeHarness({kv:false});await h.incoming();assert.equal(h.rows().length,1);assert.equal(h.sends.length,0);assert.equal(h.forwards.length,2);});
await test('delivery failure does not roll back registry, original send policy unchanged',async()=>{const h=makeHarness({failEmail:true});await h.incoming();assert.equal(h.rows().length,1);assert.equal(h.sends.length,1);assert.equal(h.forwards.length,2);assert.ok([...h.values.values()].some(v=>v.includes('auto_reply_failed')));});
await test('duplicate delivery same message ID leaves one record and one reply',async()=>{const h=makeHarness();const id=await h.incoming();await h.incoming({id});assert.equal(h.rows().length,1);assert.equal(h.sends.length,1);assert.equal(h.forwards.length,4);assert.equal(h.sync.length,2);});
await test('D1 failure preserves existing forwarding and truthful acknowledgement',async()=>{const h=makeHarness({failD1:true});await h.incoming();assert.equal(h.rows().length,0);assert.equal(h.forwards.length,2);assert.equal(h.sends.length,1);assert.match(h.sends[0].text,/could not be verified/);assert.doesNotMatch(h.sends[0].text,/Testna ulica 9/);});
await test('redelivery can recover an earlier failed D1 write without sending duplicate reply',async()=>{const h=makeHarness({failD1:true});const id=await h.incoming();assert.equal(h.rows().length,0);h.recoverD1();await h.incoming({id});assert.equal(h.rows().length,1);assert.equal(h.sends.length,1);assert.equal(h.forwards.length,4);assert.match(h.sends[0].text,/could not be verified/);});
await test('spoofed inbound receipt header ignored; outgoing record generated by worker',async()=>{const h=makeHarness();const fake='GNK-INBOX-20261224-ZAG-00000000';await h.incoming({forgeReceipt:fake});assert.equal(h.rows().length,1);assert.notEqual(h.rows()[0].receipt,fake);assert.equal(h.rows()[0].receipt,h.sends[0].headers['X-GNK-ASG-Receipt']);});
await test('blocked sender and automatic message excluded; original forwarding unchanged',async()=>{for(const opts of [{blocked:true},{}]){const h=makeHarness(opts);await h.incoming({auto:opts.blocked?'no':'auto-replied'});assert.equal(h.rows().length,0);assert.equal(h.sends.length,0);assert.equal(h.forwards.length,2);assert.equal(h.writes(),0);}});
await test('ordinary mail uses existing reply path; no campaign registry write',async()=>{const h=makeHarness();await h.incoming({subj:'Ordinary question',body:'Could you advise on this question?'});assert.equal(h.rows().length,0);assert.equal(h.writes(),0);assert.equal(h.forwards.length,2);assert.equal(h.sends.length,1);});
await test('registration mode disabled and restrictive QA mode stay closed; approved synthetic QA only',async()=>{for(const mode of ['', 'qa']){const h=makeHarness({mode});await h.incoming();assert.equal(h.rows().length,0);assert.equal(h.writes(),0);assert.equal(h.sends.length,1);assert.match(h.sends[0].text,/not currently enabled/);}const h=makeHarness({mode:'qa'});await h.incoming({body:'INTERNAL QA TEST\n'+form});assert.equal(h.rows()[0].status,'QA_TEST');assert.equal(h.rows()[0].is_test,1);assert.match(h.sends[0].text,/does not count towards the quota/);});
await test('AI personalization off does not disable independent opt-in registry',async()=>{const h=makeHarness({disabled:true});await h.incoming();assert.equal(h.rows().length,1);assert.equal(h.sends.length,1);assert.equal(h.ai(),0);assert.doesNotMatch(h.sends[0].text,/Testna ulica 9/);});
await test('alternate Reply-To records review status, no personal fields echoed',async()=>{const h=makeHarness();await h.incoming({replyTo:'alternate@example.test'});assert.equal(h.rows()[0].status,'REVIEW_REQUIRED');assert.equal(h.sends[0].to,'alternate@example.test');assert.doesNotMatch(h.sends[0].text,/Lana Testić|Testna ulica 9|registry-qa@example.test/);});
console.log(`${passed} real-entrypoint scenarios passed; no actual email, external AI or production data used.`);

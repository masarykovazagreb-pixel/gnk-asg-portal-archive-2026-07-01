import { strict as assert } from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { parseCampaignForm } from './limited-edition-application-v1.js';
const REGISTRY_SCHEMA = readFileSync(new URL('./schema/limited-edition-applications-v1.sql', import.meta.url),'utf8');
import { prepareAiAutoReply } from './ai-inbound-auto-reply-v2.js';
const sender='qa@example.test', recipient='info@gnk-asg.hr', subject='APPLICATION FOR LIMITED EDITION 2027';
const ref='GNK-INBOX-20261224-ZAG-ABCDEF01';
const form=`Full name: Lana Testić\nContact email: ${sender}\nFull delivery address (street, house number): Testna ulica 9\nCity and postal code: Testgrad 00000\nCountry: Testland\nI confirm I am an adult and accept the published terms: YES`;
let ai=0,passed=0;
function makeDB({failWrite=false,failRead=false,missingSchema=false}={}){
 const sqlite=new DatabaseSync(':memory:'); if(!missingSchema) sqlite.exec(REGISTRY_SCHEMA);
 const db={prepare(sql){const stmt=sqlite.prepare(sql); let args=[];return {bind(...values){args=values;return this;},async run(){if(failWrite) throw Error('mock write failure');stmt.run(...args);return {success:true};},async first(){if(failRead)throw Error('mock read failure');return stmt.get(...args)||null;}}}};
 return {db,sqlite, rows:()=>missingSchema?[]:sqlite.prepare('SELECT * FROM limited_edition_applications_v1').all()};
}
async function invoke({body=form,mode='open',from=sender,headerFrom=from,to=recipient,replyTo=from,subj=subject,id='<synthetic@example.test>',reference=ref,secondReference=reference, db=makeDB(), allow=sender}={}){
 const headers=new Headers({from:`Synthetic <${headerFrom}>`,to,subject:subj,'message-id':id});
 const raw=new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode(`Content-Type: text/plain; charset=utf-8\r\n\r\n${body}`));controller.close();}});
 const message={from,to,headers,raw};let result;const env={GNK_ASG_D1:db.db,LIMITED_EDITION_REGISTRATION_MODE:mode,LIMITED_EDITION_QA_SENDER:allow,EMAIL:{async send(payload){result=payload;return {messageId:'synthetic'};}},AI:{async run(){ai++;return {response:JSON.stringify({language:'en',body:'Hello, this synthetic unrelated inquiry needs further review. Kind regards'})};}}};
 const {env:wrapped}=prepareAiAutoReply(message,env);
 await wrapped.EMAIL.send({to:replyTo,from:{email:recipient,name:'GNK ASG'},bcc:'audit@example.test',replyTo:recipient,subject:`Re: ${subj}`,text:`Received. Reference: ${reference}`,headers:{'Auto-Submitted':'auto-replied','X-GNK-ASG-Receipt':reference,'X-GNK-ASG-Reference':secondReference}});
 return {result,db,rows:db.rows()};
}
async function test(name,fn){await fn();passed++;console.log('PASS',name);}
await test('QA receipt is actually stored and identically echoed to sender with reference and no allocation',async()=>{const {result,rows}=await invoke({body:'INTERNAL QA TEST\n'+form,mode:'qa'});assert.equal(rows.length,1);const row=rows[0];assert.equal(row.status,'QA_TEST');assert.equal(row.is_test,1);assert.equal(row.receipt,ref);assert.equal(row.sender_email,sender);assert.equal(row.reply_email,sender);assert.deepEqual(JSON.parse(row.form_json),parseCampaignForm(form).form);assert.match(result.text,/Hello Lana Testić/);assert.match(result.text,/Internal test recorded/);assert.match(result.text,/Testna ulica 9/);assert.match(result.text,/Testgrad 00000/);assert.ok(result.text.includes(sender)&&result.text.includes(ref));assert.equal(result.to,sender);assert.ok(result.bcc.includes('audit@example.test'));assert.match(result.text,/does not confirm eligibility/);});
await test('ordinary valid application is pending review, never allocated',async()=>{const {result,rows}=await invoke();assert.equal(rows[0].status,'PENDING_REVIEW');assert.equal(rows[0].is_test,0);assert.match(result.text,/recorded in the register/);assert.match(result.text,/does not confirm eligibility/);});
await test('incomplete form stored for review, incomplete correctly stated',async()=>{const {result,rows}=await invoke({body:form.replace(/Country: Testland\n/,'')});assert.equal(rows[0].status,'INCOMPLETE');assert.match(result.text,/incomplete/);assert.equal(JSON.parse(rows[0].form_json).country,'');});
await test('alternate Reply-To does not get personal details',async()=>{const {result,rows}=await invoke({replyTo:'other@example.test'});assert.equal(rows[0].status,'REVIEW_REQUIRED');assert.doesNotMatch(result.text,/Lana Testić|Testna ulica 9|qa@example.test/);assert.equal(result.to,'other@example.test');});
await test('claimed From mismatch suppresses details',async()=>{const {result,rows}=await invoke({headerFrom:'other@example.test'});assert.equal(rows[0].status,'REVIEW_REQUIRED');assert.doesNotMatch(result.text,/Lana Testić|Testna ulica 9/);});
await test('contact email mismatch suppresses details',async()=>{const {result,rows}=await invoke({body:form.replace(sender,'other@example.test')});assert.equal(rows[0].status,'REVIEW_REQUIRED');assert.doesNotMatch(result.text,/Lana Testić|Testna ulica 9/);});
await test('multiple destinations suppress details',async()=>{const {result,rows}=await invoke({replyTo:[sender,'other@example.test']});assert.equal(rows[0].status,'REVIEW_REQUIRED');assert.doesNotMatch(result.text,/Lana Testić|Testna ulica 9/);});
await test('duplicate field rejected rather than guessed',async()=>{const {result,rows}=await invoke({body:form+'\nFull name: Another Person'});assert.equal(rows[0].status,'INCOMPLETE');assert.equal(JSON.parse(rows[0].form_json).fullName,'');assert.doesNotMatch(result.text,/Hello Lana|Hello Another/);});
await test('failed insert means registration not confirmed',async()=>{const {result,rows}=await invoke({db:makeDB({failWrite:true})});assert.equal(rows.length,0);assert.match(result.text,/could not be verified/);assert.doesNotMatch(result.text,/Testna ulica 9/);});
await test('failed read-back means registration not confirmed even after write',async()=>{const {result,rows}=await invoke({db:makeDB({failRead:true})});assert.equal(rows.length,1);assert.match(result.text,/could not be verified/);assert.doesNotMatch(result.text,/Testna ulica 9/);});
await test('missing schema fails closed',async()=>{const {result}=await invoke({db:makeDB({missingSchema:true})});assert.match(result.text,/could not be verified/);});
await test('default mode creates no record',async()=>{const {result,rows}=await invoke({mode:''});assert.equal(rows.length,0);assert.match(result.text,/not currently enabled/);});
await test('QA mode excludes normal applications and unauthorized test sender',async()=>{for(const opts of [{mode:'qa'},{mode:'qa',body:'INTERNAL QA TEST\n'+form,allow:'other@example.test'},{mode:'open',body:'INTERNAL QA TEST\n'+form,allow:'other@example.test'}]){const {result,rows}=await invoke(opts);assert.equal(rows.length,0);assert.match(result.text,/not currently enabled/);}});
await test('identical retry remains a single record',async()=>{const db=makeDB();await invoke({db});const {result,rows}=await invoke({db});assert.equal(rows.length,1);assert.match(result.text,/recorded in the register/);});
await test('same receipt with different form never confirms changed data',async()=>{const db=makeDB();await invoke({db});const {result,rows}=await invoke({db,body:form.replace('Testna ulica 9','Different Street 1')});assert.equal(rows.length,1);assert.match(result.text,/could not be verified/);assert.doesNotMatch(result.text,/Different Street 1/);});
await test('same message id with different reference cannot create second record',async()=>{const db=makeDB();await invoke({db});const {result,rows}=await invoke({db,reference:'GNK-INBOX-20261224-ZAG-ABCDEF02'});assert.equal(rows.length,1);assert.match(result.text,/could not be verified/);});
await test('mismatched trusted receipt headers do not register',async()=>{const {result,rows}=await invoke({secondReference:'GNK-INBOX-20261224-ZAG-ABCDEF02'});assert.equal(rows.length,0);assert.match(result.text,/could not be verified/);});
await test('financial request never confirms a binding obligation',async()=>{const {result,rows}=await invoke({body:form+'\nPlease confirm payment of the invoice.'});assert.equal(rows[0].status,'REVIEW_REQUIRED');assert.match(result.text,/Financial or business matters require human review/);});
assert.equal(ai,0,'campaign must not call AI');
await test('other recipient or subject never writes registry',async()=>{for(const opts of [{subj:'Other inquiry'},{to:'contact@gnk-asg.hr'}]){const {rows}=await invoke(opts);assert.equal(rows.length,0);}});
console.log(`${passed} scenarios passed; campaign AI calls: 0; production writes: 0; live emails: 0`);

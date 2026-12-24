import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
const closed=fs.readFileSync('../../assets/limited-edition-quiz.html','utf8'), active=fs.readFileSync('quiz-synthetic-fixture.html','utf8'), script=fs.readFileSync('entry-flow.js','utf8'), acsp=fs.readFileSync('quiz-synthetic-csp.txt','utf8');
let pass=0;
function ok(s){console.log('PASS',++pass,s)}
assert(!/<script|mailto:|<form|type="submit"|public-safe (?:application )?code/.test(closed));
assert.match(closed,/href="#application" data-answer="8"/);
assert.equal((closed.match(/href="#retry" data-answer=/g)||[]).length,3);
assert.match(closed,/readonly value="test@example.invalid"/);
assert.match(closed,/button disabled>Send application — not open/);
ok('closed default static, quiz present, readonly fields, no mailto/form/script/public code');
const hash=crypto.createHash('sha256').update(script).digest('base64');
assert(acsp.includes("'sha256-"+hash+"'"));
assert(active.includes('<script>'+script+'</script>'));
assert(acsp.includes("connect-src 'none'")&&acsp.includes("form-action 'none'"));
assert.match(active,/data-entry-mode="synthetic-fixture"/);assert.match(active,/LOCAL SYNTHETIC TEST ONLY/);
assert.match(active,/dialog\{[^}]*width:min\(560px,calc\(100% - 24px\)\);max-height:90dvh;overflow:auto/);
assert.match(active,/viewport" content="width=device-width,initial-scale=1"/);
assert(!/<form|type="submit"|public-safe (?:application )?code/.test(active));
ok('exact CSP script hash, no network/form action, responsive mobile CSS/dialog contract');
class Element {
  constructor(id){this.id=id;this.handlers={};this.attributes={};this.value='';this.textContent='';this.checked=false;this.hidden=true;this.open=false;this.dataset={};}
  addEventListener(name,fn){(this.handlers[name]??=[]).push(fn);}
  trigger(name,props={}){const event={defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...props};for(const fn of this.handlers[name]||[])fn(event);return event;}
  removeAttribute(n){delete this.attributes[n];}
  setAttribute(n,v){this.attributes[n]=v;}
  focus(){}
  checkValidity(){return true;}
  showModal(){this.open=true;}
  close(){this.open=false;this.trigger('close');}
}
function fixture(mode='synthetic-fixture'){
  const ids=['entry-dialog','field-name','field-email','field-street','field-city','field-postal','field-country','terms','email-draft','draft-status','validation-status','quiz-status','close-entry','prepare-email'];
  const els=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
  const buttons=['4','6','8','12'].map(x=>Object.assign(new Element(x),{dataset:{answer:x}}));
  const window=new Element('window');
  let network=0;
  vm.runInNewContext(script,{document:{documentElement:{dataset:{entryMode:mode}},querySelector:s=>els[s.slice(1)],querySelectorAll:s=>buttons},window,encodeURIComponent,
    fetch(){network++;throw Error('network denied')},localStorage:{setItem(){throw Error('storage denied')}},sessionStorage:{setItem(){throw Error('storage denied')}},location:{assign(){throw Error('navigation denied')}}});
  return{els,buttons,window,network:()=>network,answer:x=>buttons.find(button=>button.dataset.answer===x).trigger('click'),prepare:()=>els['prepare-email'].trigger('click'),link:()=>els['email-draft'].attributes.href};
}
const inert=fixture('closed');inert.answer('8');assert.equal(inert.els['entry-dialog'].open,false);assert.equal(inert.link(),undefined);ok('script is inert in all non-synthetic modes');
const h=fixture();
for(const x of ['4','6','12']){h.answer(x);assert.match(h.els['quiz-status'].textContent,/Not quite/);assert.equal(h.els['entry-dialog'].open,false);}
h.answer('8');assert(h.els['entry-dialog'].open);assert.equal(h.link(),undefined);ok('correct/wrong flow executes exact script in local synthetic DOM contract');
h.prepare();assert.match(h.els['validation-status'].textContent,/required fields/);
const fields={name:'Synthetic Čović',email:'test+fixture@example.invalid',street:'Test & Oak #8',city:'Test City',postal:'00000',country:'Testland'};
for(const [id,value] of Object.entries(fields))h.els['field-'+id].value=value;
h.els['field-email'].value='invalid';h.prepare();assert.match(h.els['validation-status'].textContent,/valid contact/);assert.equal(h.link(),undefined);
h.els['field-email'].value=fields.email;h.prepare();assert.match(h.els['validation-status'].textContent,/adult eligibility/);
h.els.terms.checked=true;h.els['field-street'].value='Street\r\nCountry: spoof';h.prepare();assert.match(h.els['validation-status'].textContent,/required fields/);assert.equal(h.link(),undefined);
ok('missing/invalid fields, absent consent and embedded control/newline injection reject');
h.els['field-street'].value=fields.street;h.prepare();
const uri=new URL(h.link());
assert.equal(uri.protocol,'mailto:');assert.equal(uri.pathname,'info@gnk-asg.hr');assert.equal(uri.searchParams.get('subject'),'APPLICATION FOR LIMITED EDITION 2027');
assert.deepEqual([...uri.searchParams.keys()],['subject','body']);
const body=uri.searchParams.get('body');
assert(body.includes('Full name: Synthetic Čović\r\nContact email: test+fixture@example.invalid'));
assert(body.includes('Full delivery address (street, house number): Test & Oak #8'));
assert(body.includes('City and postal code: Test City, 00000'));
assert(body.includes('I confirm that I am an adult and accept the published participation terms: YES.'));
assert(!body.includes('GNK-INBOX'));assert.match(h.els['draft-status'].textContent,/Email prepared locally.*send the message yourself.*not a receipt, reservation/s);
ok('exact recipient/subject/published form, Unicode and URI characters encoded, honest prepared-only message, no reference');
assert.equal(h.els['email-draft'].trigger('click').defaultPrevented,true);assert.match(h.els['draft-status'].textContent,/no email opened or sent/);
ok('fixture external email action prevented');
h.els['field-city'].trigger('input');assert.equal(h.link(),undefined);
h.els['close-entry'].trigger('click');h.answer('8');
assert(Object.keys(fields).every(id=>h.els['field-'+id].value===''));assert.equal(h.els.terms.checked,false);assert.equal(h.link(),undefined);
ok('edit invalidates draft; closing clears all private values');
for(const [id,value] of Object.entries(fields))h.els['field-'+id].value=value;
h.els.terms.checked=true;h.prepare();assert(h.link());h.window.trigger('pagehide');assert.equal(h.link(),undefined);assert.equal(h.els['entry-dialog'].open,false);
ok('pagehide clears email URI and values');
h.answer('8');for(const [id,value] of Object.entries(fields))h.els['field-'+id].value=value;h.els.terms.checked=true;h.els['field-street'].value='東京'.repeat(100);h.els['field-country'].value='東京'.repeat(50);h.prepare();
assert.equal(h.link(),undefined);assert.match(h.els['validation-status'].textContent,/too long/);
assert.equal(h.network(),0);
ok('overlong encoded email safely rejected; no network or persistent storage attempted');
console.log('ALL '+pass+' DOM/URI/CSP contract scenarios passed. Actual mobile rendering NOT verified: Chromium binary missing. No production mail/deploy.');

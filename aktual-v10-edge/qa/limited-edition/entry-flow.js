/* SYNTHETIC private UI fixture only; not an active campaign. */
(() => {
  'use strict';
  if (document.documentElement.dataset.entryMode !== 'synthetic-fixture') return;
  const dialog=document.querySelector('#entry-dialog');
  const inputs=['name','email','street','city','postal','country'].map(id=>document.querySelector('#field-'+id));
  const consent=document.querySelector('#terms'), link=document.querySelector('#email-draft'), result=document.querySelector('#draft-status'), error=document.querySelector('#validation-status'), feedback=document.querySelector('#quiz-status');
  const recipient='info@gnk-asg.hr', subject='APPLICATION FOR LIMITED EDITION 2027';
  const noControl=v=>!(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v));
  const validEmail=v=>/^[A-Z0-9.!#$%&'*+/=?^_{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+$/i.test(v)&&v.length<=254;
  let solved=false;
  function clearDraft(){link.removeAttribute('href');link.hidden=true;result.textContent='';error.textContent='';}
  function clearAll(){clearDraft();for(const field of inputs)field.value='';consent.checked=false;solved=false;}
  function close(){if(dialog.open)dialog.close();clearAll();}
  for(const answer of document.querySelectorAll('[data-answer]')) answer.addEventListener('click',()=>{
    clearAll();
    if(answer.dataset.answer==='8'){solved=true;feedback.textContent='Correct!';dialog.showModal();inputs[0].focus();}
    else feedback.textContent='Not quite. Try again!';
  });
  dialog.addEventListener('close',clearAll);
  dialog.addEventListener('cancel',clearAll);
  document.querySelector('#close-entry').addEventListener('click',close);
  for(const field of [...inputs,consent])field.addEventListener('input',clearDraft);
  window.addEventListener('pagehide',close);
  window.addEventListener('pageshow',e=>{if(e.persisted)close();});
  document.querySelector('#prepare-email').addEventListener('click',()=>{
    clearDraft();
    if(!solved||!dialog.open){error.textContent='Answer the quiz first.';return;}
    const raw=inputs.map(field=>field.value.trim()), caps=[80,254,200,100,30,100];
    for(let i=0;i<raw.length;i++){
      if(!raw[i]||raw[i].length>caps[i]||!noControl(raw[i])||!inputs[i].checkValidity()){
        error.textContent='Complete all required fields with valid text.';inputs[i].focus();return;
      }
    }
    const [name,mail,street,city,postal,country]=raw;
    if(!validEmail(mail)){error.textContent='Enter a valid contact email address.';inputs[1].focus();return;}
    if(!consent.checked){error.textContent='Confirm adult eligibility and acceptance of published terms.';consent.focus();return;}
    const body=[
      'I am applying for a complimentary GNK ASG Limited Edition 2027 gift pack.',
      'Full name: '+name,
      'Contact email: '+mail,
      'Full delivery address (street, house number): '+street,
      'City and postal code: '+city+', '+postal,
      'Country: '+country,
      'I confirm that I am an adult and accept the published participation terms: YES.'
    ].join('\r\n');
    const href='mailto:'+recipient+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
    if(href.length>1900){error.textContent='The prepared draft is too long for a reliable mail app handoff. Use the official guide to compose the email yourself.';return;}
    link.setAttribute('href',href); link.hidden=false;
    result.textContent='Email prepared locally. In the approved campaign you would open your mail app, check that the From address matches your contact email, and send the message yourself. Wait for the private email confirmation. This is not a receipt, reservation, or delivery guarantee.';
  });
  link.addEventListener('click',e=>{e.preventDefault();result.textContent='Local test only: no email opened or sent. Your application is not submitted or reserved.';});
})();

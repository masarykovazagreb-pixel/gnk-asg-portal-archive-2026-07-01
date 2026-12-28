(() => {
  'use strict';
  const requested=new URLSearchParams(location.search).get('lang');
  const sr=location.pathname.replace(/\/$/,'')==='/radio/player'&&requested==='sr';
  const en=!sr&&(requested==='en'||(document.documentElement.lang||'').startsWith('en'));
  if(sr){
    document.documentElement.lang='sr-Latn';
    document.title='AKTUAL MEDIA RADIO – slušajte radio';
    document.querySelectorAll('[data-sr]').forEach(el=>{el.textContent=el.dataset.sr});
    document.querySelectorAll('[data-sr-aria]').forEach(el=>{el.setAttribute('aria-label',el.dataset.srAria);if(el.title)el.title=el.dataset.srAria});
    const edition=document.getElementById('radioEditionLink');
    if(edition)edition.href='/aktual/?country=srbija';
  }
  if(en){
    // Static player labels in English (?lang=en); dynamic texts come from the player engine.
    document.documentElement.lang='en';
    document.querySelectorAll('[data-en]').forEach(el=>{el.textContent=el.dataset.en});
    document.querySelectorAll('[data-en-aria]').forEach(el=>{el.setAttribute('aria-label',el.dataset.enAria);if(el.title)el.title=el.dataset.enAria});
  }
  let installPrompt=null;
  const button=document.getElementById('radioInstallBtn');
  const help=document.getElementById('radioInstallHelp');

  function setHelp(){
    if(!help)return;
    const standalone=window.matchMedia?.('(display-mode: standalone)').matches;
    if(standalone){
      help.textContent=sr?'AKTUAL MEDIA RADIO radi kao instalirana aplikacija.':en?'AKTUAL MEDIA RADIO is running as an installed app.':'AKTUAL MEDIA RADIO radi kao instalirana aplikacija.';
      if(button)button.hidden=true;
      return;
    }
    help.textContent=sr
      ?'Chrome/Edge: izaberite Instaliraj kada je ponuđeno. Safari na macOS-u: File → Add to Dock. Drugi pregledači mogu ponuditi prečicu.'
      :en
      ?'Chrome/Edge: use Install when offered. Safari on macOS: File → Add to Dock. Other browsers may offer a shortcut instead.'
      :'Chrome/Edge: koristite Instaliraj kada je ponuđeno. Safari na macOS-u: File → Add to Dock. Drugi preglednici mogu ponuditi prečac.';
  }

  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    installPrompt=event;
    if(button)button.hidden=false;
  });
  window.addEventListener('appinstalled',()=>{installPrompt=null;if(button)button.hidden=true;setHelp()});

  button?.addEventListener('click',async()=>{
    if(installPrompt){
      await installPrompt.prompt();
      installPrompt=null;
      button.hidden=true;
      setHelp();
      return;
    }
    setHelp();
  });

  if('serviceWorker' in navigator){
    window.addEventListener('load',()=>navigator.serviceWorker.register('/radio/radio-sw.js',{scope:'/radio/'}).catch(()=>{}),{once:true});
  }
  setHelp();
})();
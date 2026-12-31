(()=>{
 const script=document.currentScript
 const {city,zone,country}=script.dataset
 const en=new URLSearchParams(location.search).get('lang')==='en'
 const panel=document.querySelector('.am-own')
 const promo=document.querySelector('.am-edition-promo')
 const rotation=document.querySelector('.am-global-rotation')
 let mounted=false,attempts=0
 function mount(){
  if(mounted)return
  if(document.querySelector('.pl-root')&&!document.querySelector('.pl-feed .pl-article,.pl-feed .pl-error')&&++attempts<80){setTimeout(mount,200);return}
  const target=document.querySelector('.am-desk')||document.querySelector('main')||document.querySelector('header')
  if(!target||target.querySelector('.am-local'))return
  mounted=true
  const local=document.createElement('section')
  local.className='am-local'
  local.innerHTML='<div><strong></strong><time></time></div><div class="am-temperatures"></div><a href="https://www.met.no/en" rel="noopener" target="_blank">MET Norway ↗</a>'
  local.querySelector('strong').textContent=city+' '
  const fmt=new Intl.DateTimeFormat(en?'en-GB':'hr-HR',{timeZone:zone,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  const tick=()=>{local.querySelector('time').textContent=fmt.format(new Date())}
  tick();setInterval(()=>{if(!document.hidden)tick()},1000)
  if(target.matches('header'))target.after(local)
  else target.prepend(local)
  if(panel){
   local.after(panel)
   const strip=panel.querySelector('.am-strip')
   let paused=matchMedia('(prefers-reduced-motion: reduce)').matches
   const toggle=document.createElement('button')
   toggle.type='button'
   const draw=()=>toggle.textContent=paused?(en?'Play':'Pokreni'):(en?'Pause':'Pauza')
   toggle.onclick=()=>{paused=!paused;draw()};draw()
   if(strip.children.length>1){
    panel.firstElementChild.insertBefore(toggle,panel.firstElementChild.lastElementChild)
    let lastInput=0
    for(const ev of ['touchstart','wheel','pointerdown','keydown'])strip.addEventListener(ev,()=>lastInput=Date.now(),{passive:true})
    setInterval(()=>{
     if(document.hidden||paused||strip.matches(':hover,:focus-within')||Date.now()-lastInput<14000)return
     strip.scrollTo({left:strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-8?0:strip.scrollLeft+strip.firstElementChild.offsetWidth+12,behavior:'smooth'})
    },7000)
   }
  }
  if(promo)local.before(promo)
  if(rotation)local.before(rotation)
  async function forecast(){
   const out=local.querySelector('.am-temperatures')
   try{
    const r=await fetch('/aktual/api/vrijeme?country='+encodeURIComponent(country))
    if(!r.ok)throw Error()
    const {points}=await r.json()
    out.replaceChildren()
    for(const p of points){
     const n=document.createElement('span')
     const clock=new Intl.DateTimeFormat(en?'en-GB':'hr-HR',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(p.time))
     const icon=/snow|sleet/.test(p.icon)?'❄':/rain|thunder/.test(p.icon)?'☂':/cloud|fog/.test(p.icon)?'☁':/night/.test(p.icon)?'☾':'☀'
     n.textContent=clock+'  '+icon+' '+p.temp+'°C'+(p.rain?' · '+p.rain+' mm':'')
     out.append(n)
    }
   }catch{out.textContent=en?'Forecast unavailable':'Prognoza trenutačno nije dostupna'}
  }
  forecast();setInterval(()=>{if(!document.hidden)forecast()},1800000)
 }
 if(document.readyState==='complete')mount()
 else window.addEventListener('load',mount,{once:true})
 setTimeout(mount,2200)
})()

;(()=>{if(!(/^\/aktual\/radioaktual\/?$/.test(location.pathname)||(location.pathname==="/aktual/"&&new URLSearchParams(location.search).get("radio")==="1")))return;const aktualRadioUi=new URLSearchParams(location.search).get("lang")==="en"?"<section id=\"aktual-radio-install\" aria-labelledby=\"radio-install-heading\" style=\"border:1px solid #d36a76;padding:1rem;margin:1.5rem 0;border-radius:1rem;background:#23191e;color:#fff\"><h2 id=\"radio-install-heading\">Add Aktual Radio to your Home Screen</h2><button type=\"button\" data-install-offer hidden style=\"padding:.65rem 1rem;margin:.5rem 0;background:#ffdd73;color:#201400;border-radius:.5rem;font-weight:bold\">Install Aktual Radio</button><p><strong>iPhone / Safari:</strong> Share → Add to Home Screen → turn on Open as Web App if offered → Add.</p><p><strong>Android:</strong> Tap Install Aktual Radio if offered. Otherwise, open the Chrome menu ⋮ and choose Add to Home Screen or Install app.</p><p>The icon opens this radio directly. Live streams require an internet connection.</p><p><a style=\"color:#ffdc72\" lang=\"hr\" href=\"/aktual/radioaktual\">Upute na hrvatskom</a></p><nav aria-label=\"Aktual Media quick menu\" data-aktual-radio-menu><ul><li><a href=\"/aktual/\">Home</a></li><li><a href=\"/aktual/?country=hrvatska\">Croatia</a></li><li><a href=\"/aktual/svijet\">World</a></li><li><a href=\"/aktual/sport\">Sports</a></li><li><a href=\"/aktual/izdanja/\">Editions</a></li><li><a href=\"/aktual/radioaktual\">Listen to Aktual Radio</a></li></ul></nav></section>":"<section id=\"aktual-radio-install\" aria-labelledby=\"radio-install-heading\" style=\"border:1px solid #d36a76;padding:1rem;margin:1.5rem 0;border-radius:1rem;background:#23191e;color:#fff\"><h2 id=\"radio-install-heading\">Dodaj Aktual Radio na početni zaslon</h2><button type=\"button\" data-install-offer hidden style=\"padding:.65rem 1rem;margin:.5rem 0;background:#ffdd73;color:#201400;border-radius:.5rem;font-weight:bold\">Instaliraj Aktual Radio</button><p><strong>iPhone / Safari:</strong> Dijeli → Dodaj na početni zaslon → uključi Otvori kao web-aplikaciju ako je ponuđeno → Dodaj.</p><p><strong>Android:</strong> Dodirni Instaliraj Aktual Radio ako je ponuđeno. Inače u izborniku Chromea ⋮ odaberi Dodaj na početni zaslon ili Instaliraj aplikaciju.</p><p>Ikona otvara ovaj radio. Za slušanje uživo potrebna je internetska veza.</p><p><a style=\"color:#ffdc72\" lang=\"en\" href=\"/aktual/radioaktual?lang=en\">Instructions in English</a></p><nav aria-label=\"Brzi izbornik Aktual Media\" data-aktual-radio-menu><ul><li><a href=\"/aktual/\">Naslovnica</a></li><li><a href=\"/aktual/?country=hrvatska\">Hrvatska</a></li><li><a href=\"/aktual/svijet\">Svijet</a></li><li><a href=\"/aktual/sport\">Sport</a></li><li><a href=\"/aktual/izdanja/\">Sva izdanja</a></li><li><a href=\"/aktual/radioaktual\">Slušaj Aktual Radio</a></li></ul></nav></section>";(() => {
 let offer
 let installed=false
 const selector='[data-install-offer]'
 const sync=()=>{
   const area=document.querySelector('#aktual-radio-install')
   if(!area)return
   if(installed||matchMedia('(display-mode: standalone)').matches||navigator.standalone){area.hidden=true;return}
   const button=area.querySelector(selector)
   if(button)button.hidden=!offer
 }
 window.addEventListener('beforeinstallprompt',event=>{
   if(typeof event.prompt!=='function')return
   event.preventDefault()
   offer=event
   sync()
 })
 window.addEventListener('appinstalled',()=>{installed=true;offer=undefined;sync()})
 document.addEventListener('DOMContentLoaded',sync,{once:true})
 document.addEventListener('click',async event=>{
   if(!event.target?.closest?.(selector)||!offer)return
   const current=offer;offer=undefined;sync()
   try{await current.prompt()}catch{}
 })
})()
;(() => {
 const home=location.pathname==='/aktual/'&&new URLSearchParams(location.search).get('radio')==='1'
 if(!home&&!/^\/aktual\/radioaktual\/?$/.test(location.pathname))return
 const button='button[aria-label="AKTUAL MEDIA RADIO"]'
 const expanded='button[aria-label="Pokreni radio"],button[aria-label="Zaustavi radio"]'
 let unwanted=false
 document.addEventListener('click',event=>{if(event.isTrusted&&event.target?.closest?.(button))unwanted=true},true)
 const tryOpen=(left)=>{
  if(unwanted||document.querySelector(expanded)||left===0)return
  document.querySelector(button)?.click()
  // Hydration may not yet be complete. Stop as soon as the existing player renders.
  setTimeout(()=>tryOpen(left-1),250)
 }
 const ready=()=>setTimeout(()=>tryOpen(6),450)
 if(document.readyState==='complete')ready()
 else window.addEventListener('load',ready,{once:true})
})()
;(() => {
 if(!/^\/aktual\/radioaktual\/?$/.test(location.pathname))return
 const target='/aktual/radioaktual/manifest.webmanifest'
 const icon='/aktual/deploy/radio-icon-180.png'
 const normalize=(rel,href)=>{
   const elements=Array.from(document.head.querySelectorAll('link[rel="'+rel+'"]'))
   if(!elements.length){const node=document.createElement('link');node.rel=rel;node.href=href;document.head.append(node);return}
   // Keep framework-owned nodes; after hydration every matching link must have the radio value.
   for(const node of elements)if(node.getAttribute('href')!==href)node.setAttribute('href',href)
 }
 const reconcile=()=>{normalize('manifest',target);normalize('apple-touch-icon',icon)}
 const afterHydrate=(remaining)=>{
  if(document.querySelector('button[aria-label="Pokreni radio"],button[aria-label="Zaustavi radio"]')){
   new MutationObserver(reconcile).observe(document.head,{childList:true,subtree:true,attributes:true,attributeFilter:['href']})
   setTimeout(reconcile,600);return
  }
  if(remaining>0)setTimeout(()=>afterHydrate(remaining-1),150)
 }
 if(document.readyState==='complete')afterHydrate(24)
 else window.addEventListener('load',()=>afterHydrate(24),{once:true})
})()
;(() => {
 if(!/^\/aktual\/radioaktual\/?$/.test(location.pathname)||typeof aktualRadioUi!=='string')return
 const insert=()=>{
  if(document.querySelector('#aktual-radio-install'))return
  const main=document.querySelector('main')
  if(!main)return
  const template=document.createElement('template')
  template.innerHTML=aktualRadioUi
  main.insertAdjacentElement('afterend',template.content.firstElementChild)
 }
 let pending
 const observer=new MutationObserver(()=>{
  if(!document.querySelector('#aktual-radio-install')&&!pending)pending=setTimeout(()=>{pending=undefined;insert()},25)
 })
 const start=(remaining=24)=>{
  if(!document.querySelector('button[aria-label="Pokreni radio"],button[aria-label="Zaustavi radio"]')){
   if(remaining>0)setTimeout(()=>start(remaining-1),150)
   return
  }
  setTimeout(()=>{insert();observer.observe(document.body,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),5000)},700)
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>start(),{once:true});else start()
})()

})();
/* AKTUAL NEWS independent single-audio controller; additive, no other audio touched. */
;(()=>{'use strict';if(!/^\/aktual(?:\/|$)/.test(location.pathname)||/^\/aktual\/(?:objavi|admin|operator)(?:\/|$)/.test(location.pathname))return;
const ORIGIN='https://aktual-news-radio-3012.astraltern260.chatgpt.site';const ID='aktual-news-independent-controller-v1';if(document.getElementById(ID))return;
const audio=document.createElement('audio');audio.id=ID;audio.preload='none';audio.setAttribute('playsinline','');audio.src=ORIGIN+'/news.mp3';audio.hidden=true;audio.volume=.9;
const stationNames=['Synthwave','Classic Rock','Top Hits','Lo-Fi','Country','Jazz'];let running=false,epoch=0,playlistSelected=false,integrated=null,legacyRow=null,legacyDisplay='';
function views(){return [...document.querySelectorAll('[data-aktual-news-start]')]}
function status(s){for(const node of document.querySelectorAll('[data-aktual-news-status]'))node.textContent=s;for(const b of views()){b.textContent=running?'Ⅱ PAUZIRAJ AKTUAL NEWS':'▶ SLUŠAJ AKTUAL NEWS';b.setAttribute('aria-pressed',String(running))}if(integrated){const b=integrated.querySelector('[data-news-transport-toggle]');if(b){b.textContent=running?'Ⅱ':'▶';b.setAttribute('aria-label',running?'Pauziraj AKTUAL NEWS':'Pokreni AKTUAL NEWS')}const n=integrated.querySelector('[data-news-transport-status]');if(n)n.textContent=running?'Slušanje govornog biltena':'Spremno · vijesti'}}
function pause(){epoch++;running=false;audio.pause();status('Zaustavljeno. HR · SR · EN · DE')}
function toggle(){if(running){pause();return}let e=++epoch;running=true;status('Učitavam vijesti…');audio.muted=false;audio.src=ORIGIN+'/news.mp3';audio.play().catch(()=>{if(e!==epoch)return;running=false;status('Bilten nije dostupan. Otvorite zasebnu stanicu.')})}
audio.addEventListener('playing',()=>{if(!running){audio.pause();return}status('Slušaš govorni bilten · HR / SR / EN / DE')});audio.addEventListener('ended',async()=>{if(!running)return;const e=++epoch;try{const r=await fetch(ORIGIN+'/api/status',{credentials:'omit',cache:'no-store'});const m=await r.json();if(e!==epoch||!running)return;if(!r.ok||!m.available||Date.now()>=Date.parse(m.expiresAt)){running=false;status('Čekam novi bilten. Otvorite zasebnu stanicu.');return}audio.src=ORIGIN+'/news.mp3?v='+encodeURIComponent(m.issuedAt);await audio.play()}catch{if(e!==epoch)return;running=false;status('Čekam novi bilten. Otvorite zasebnu stanicu.')}});audio.addEventListener('error',()=>{if(!running)return;running=false;status('Bilten nije dostupan. Otvorite zasebnu stanicu.')});
function button(slot){const wrap=document.createElement('section');wrap.dataset.aktualNewsSlot=slot;wrap.setAttribute('aria-label','AKTUAL NEWS radio');wrap.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border:1px solid #43e2d4;border-radius:12px;background:linear-gradient(135deg,#102937,#24213b);color:white;margin:10px 0;';const b=document.createElement('button');b.type='button';b.dataset.aktualNewsStart='1';b.setAttribute('aria-pressed',String(running));b.style.cssText='flex:1;min-width:170px;min-height:44px;padding:10px 14px;font-weight:850;font-size:15px;cursor:pointer;border:0;border-radius:8px;background:linear-gradient(110deg,#3df1df,#a1d9ff,#ffadc4);color:#08232d';b.textContent=running?'Ⅱ PAUZIRAJ AKTUAL NEWS':'▶ SLUŠAJ AKTUAL NEWS';b.addEventListener('click',()=>{if(slot==='radio-list'){playlistSelected=true;connectTransport();}toggle()});const a=document.createElement('a');a.href=ORIGIN+'/';a.textContent='Otvori News Radio';a.style.cssText='color:#c3f4f3;font-size:12px;font-weight:700;text-decoration:underline';const s=document.createElement('span');s.dataset.aktualNewsStatus='1';s.setAttribute('role','status');s.setAttribute('aria-live','polite');s.style.cssText='flex-basis:100%;font-size:12px;color:#d4e4ed';s.textContent=running?'Uključeno':'HR · SR · EN · DE';wrap.append(b,a,s);return wrap}
function stationList(){for(const b of document.querySelectorAll('button')){if(!/^01\s*Synthwave\b/i.test(b.innerText||''))continue;const p=b.parentElement;if(!p)continue;const buttons=[...p.children].filter(x=>x.tagName==='BUTTON');if(stationNames.every((name,i)=>new RegExp('^0'+(i+1)+'\\s*'+name.replace('-','\\-')+'\\b','i').test(buttons[i]?.innerText||'')))return p}return null}
function restoreTransport(){if(legacyRow&&legacyRow.isConnected)legacyRow.style.display=legacyDisplay;if(integrated&&integrated.isConnected)integrated.remove();legacyRow=null;integrated=null;}
function connectTransport(){if(!playlistSelected)return;const list=stationList();const panel=list?.parentElement?.parentElement;if(!panel)return;const old=panel.querySelector('button[aria-label="Pokreni radio"],button[aria-label="Pauziraj radio"],button[aria-label="Zaustavi radio"]');if(!old)return;const row=old.parentElement;if(integrated?.isConnected&&legacyRow===row)return;restoreTransport();if(/Pauziraj|Zaustavi/.test(old.getAttribute('aria-label')||''))old.click();legacyRow=row;legacyDisplay=row.style.display||'';row.style.display='none';const wrap=document.createElement('div');wrap.dataset.aktualNewsTransport='1';wrap.style.cssText='display:flex;align-items:center;gap:8px;color:white;min-height:48px';const play=document.createElement('button');play.type='button';play.dataset.newsTransportToggle='1';play.setAttribute('aria-label',running?'Pauziraj AKTUAL NEWS':'Pokreni AKTUAL NEWS');play.textContent=running?'Ⅱ':'▶';play.style.cssText='width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#29d9cc,#79ccff);color:#082632;border:0;font-size:21px;font-weight:850;cursor:pointer;flex:none';play.addEventListener('click',toggle);const info=document.createElement('div');info.style.cssText='min-width:0;flex:1';const title=document.createElement('strong');title.textContent='AKTUAL NEWS';title.style.cssText='display:block;font-size:14px;color:#8ff0e5';const note=document.createElement('div');note.dataset.newsTransportStatus='1';note.style.cssText='font-size:11px;color:#d4dde5';note.textContent=running?'Slušanje govornog biltena':'Spremno · vijesti';info.append(title,note);const vol=document.createElement('input');vol.type='range';vol.min='0';vol.max='1';vol.step='.05';vol.value=String(audio.volume);vol.setAttribute('aria-label','Glasnoća AKTUAL NEWS');vol.style.cssText='width:65px;accent-color:#38d9da';vol.addEventListener('input',()=>{audio.volume=Number(vol.value);audio.muted=audio.volume===0});const mute=document.createElement('button');mute.type='button';mute.textContent='🔊';mute.setAttribute('aria-label','Uključi ili isključi zvuk AKTUAL NEWS');mute.style.cssText='border:0;background:transparent;color:white;cursor:pointer';mute.addEventListener('click',()=>{audio.muted=!audio.muted;mute.textContent=audio.muted?'🔇':'🔊'});wrap.append(play,info,mute,vol);row.insertAdjacentElement('afterend',wrap);integrated=wrap;}
document.addEventListener('click',e=>{if(!playlistSelected)return;const b=e.target.closest?.('button');if(!b)return;const list=stationList();if(list&&b.parentElement===list&&stationNames.some((n,i)=>new RegExp('^0'+(i+1)+'\\s*'+n.replace('-','\\-')+'\\b','i').test(b.innerText||''))){playlistSelected=false;restoreTransport();pause()}},true);
function mount(){if(!document.body)return;if(!audio.isConnected)document.body.appendChild(audio);const anchor=document.querySelector('.pl-root > .pl-breaking');let top=document.querySelector('[data-aktual-news-slot="header"]');if(anchor){if(!top){top=button('header');top.style.width='min(1110px,calc(100% - 24px))';top.style.margin='12px auto';anchor.insertAdjacentElement('afterend',top)}else if(anchor.nextElementSibling!==top){anchor.insertAdjacentElement('afterend',top)}}else if(!top){const main=document.querySelector('main');if(main){const h=main.querySelector('h1');if(h&&h.parentElement)h.insertAdjacentElement('afterend',button('header'));else if(main.parentElement)main.insertAdjacentElement('beforebegin',button('header'))}}
const list=stationList();if(list){if(!list.querySelector('[data-aktual-news-slot="radio-list"]'))list.prepend(button('radio-list'));const panel=list.parentElement?.parentElement;if(panel){for(const el of panel.querySelectorAll('div,span,p,small')){if(el.childElementCount===0&&/^6 stanica · 24\/7$/.test(el.textContent.trim()))el.textContent='7 postaja · 6 glazbenih + News';}}if(playlistSelected)connectTransport()}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();let requested=false;const observer=new MutationObserver(()=>{if(requested)return;requested=true;requestAnimationFrame(()=>{requested=false;mount()})});observer.observe(document.documentElement,{childList:true,subtree:true});window.addEventListener('pagehide',()=>{observer.disconnect();restoreTransport();pause()},{once:true});})();

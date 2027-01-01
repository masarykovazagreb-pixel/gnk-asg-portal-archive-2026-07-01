(()=>{
 const script=document.currentScript
 const {city,zone,country}=script.dataset
 const en=new URLSearchParams(location.search).get('lang')==='en'
 const panel=document.querySelector('.am-own')
 const promo=document.querySelector('.am-edition-promo')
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
/* AKTUAL NEWS shared finite schedule; independent original bed; no other audio touched. */
;(()=>{'use strict';if(!/^\/aktual(?:\/|$)/.test(location.pathname)||/^\/aktual\/(?:objavi|admin|operator)(?:\/|$)/.test(location.pathname))return;
const ORIGIN='https://aktual-news-radio-3012.astraltern260.chatgpt.site';const ID='aktual-news-independent-controller-v1';if(document.getElementById(ID))return;
const audio=document.createElement('audio');audio.id=ID;audio.preload='none';audio.setAttribute('playsinline','');audio.hidden=true;
const bed=document.createElement('audio');bed.id=ID+'-bed';bed.preload='none';bed.setAttribute('playsinline','');bed.hidden=true;const bedNext=document.createElement('audio');bedNext.id=ID+'-bed-next';bedNext.preload='none';bedNext.setAttribute('playsinline','');bedNext.hidden=true;
const stationNames=['Synthwave','Classic Rock','Top Hits','Lo-Fi','Country','Jazz'];let running=false,epoch=0,playlistSelected=false,integrated=null,legacyRow=null,legacyDisplay='',master=.9,muted=false,active=null,pollTimer=null,pending=false,controller=null,voiceStatus='',musicStatus='',voiceClock=null,voiceEndTimer=null;
function createMusicTimeline(tracks,notify){'use strict';let running=false,epoch=0,active=-1,current=null,next=null,vol=.9,muted=false,timer=null,clock=null,controller=null,pending=false,handoffBusy=false,endTimer=null;
const full=s=>ORIGIN+s.url;const now=()=>clock?clock.server+performance.now()-clock.at:null,urlOK=x=>typeof x==='string'&&/^\/api\/music\/clip\/[a-f0-9]{64}\.mp3$/.test(x);
const ok=s=>s&&s.available===true&&urlOK(s.url)&&s.url.endsWith(s.sha256+'.mp3')&&Number.isFinite(s.slotStartMs)&&Number.isFinite(s.slotEndMs)&&s.slotEndMs-s.slotStartMs===32000;
function report(a,s){try{notify(a,s)}catch{}}
function level(){for(const a of tracks){a.muted=muted;a.volume=vol}}
function clearTrack(a){a.pause();a.removeAttribute('src');a.load()}
function stop(){epoch++;running=false;pending=false;handoffBusy=false;clearTimeout(endTimer);controller?.abort();controller=null;clearTimeout(timer);for(const a of tracks)clearTrack(a);active=-1;current=next=null;clock=null;report(false,'Glazba zaustavljena.')}
function armEnd(e,s,index){clearTimeout(endTimer);const expire=()=>{if(!running||e!==epoch||active!==index||current!==s)return;const t=now();if(t!==null&&t<s.slotEndMs){endTimer=setTimeout(expire,Math.max(1,s.slotEndMs-t));return}tracks[index].pause()};const t=now();if(t!==null)endTimer=setTimeout(expire,Math.max(1,s.slotEndMs-t))}
function arm(e,ms){clearTimeout(timer);if(!running||e!==epoch)return;const scheduled=ok(next)&&now()!==null?next.slotStartMs-now():null;const wait=scheduled!==null?Math.max(1,Math.min(ms,scheduled>0?scheduled:1)):Math.max(150,Math.min(ms,60000));timer=setTimeout(()=>advance(e),wait)}
async function advance(e){if(!running||e!==epoch||handoffBusy)return;if(pending){clearTimeout(timer);timer=setTimeout(()=>advance(e),50);return}const t=now();if(ok(next)&&t!==null&&t<next.slotStartMs){arm(e,next.slotStartMs-t);return}if(ok(next)&&t!==null&&t>=next.slotStartMs&&t<next.slotEndMs){const planned=next;next=null;handoffBusy=true;try{await playSlot(planned,e)}finally{if(e===epoch)handoffBusy=false}}if(running&&e===epoch)sync(e)}
function ready(a,e){if(a.readyState>=3)return Promise.resolve(true);return new Promise(resolve=>{let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(t);a.removeEventListener('canplay',yes);a.removeEventListener('error',no);resolve(v&&running&&epoch===e)};let t=setTimeout(()=>finish(a.readyState>=3),4000);const yes=()=>finish(true),no=()=>finish(false);a.addEventListener('canplay',yes,{once:true});a.addEventListener('error',no,{once:true})})}
function preload(slot,index){if(!ok(slot)||index===active)return false;const a=tracks[index];if(a.getAttribute('src')===full(slot))return true;a.pause();a.preload='auto';a.src=full(slot);a.load();return true}
async function playSlot(s,e){if(!ok(s)||!running||e!==epoch)return false;const t=now();if(t===null||t<s.slotStartMs||t>=s.slotEndMs)return false;
 let target=tracks.findIndex((a,i)=>i!==active&&a.getAttribute('src')===full(s));if(active>=0&&tracks[active].getAttribute('src')===full(s)&&!tracks[active].paused){current=s;armEnd(e,s,active);return true}if(target<0)target=active===0?1:0;
 let a=tracks[target];if(a.getAttribute('src')!==full(s)){a.src=full(s);a.preload='auto';a.load()}
 if(!await ready(a,e)||!running||e!==epoch)return false;const at=now();if(at===null||at>=s.slotEndMs)return false;try{const offset=Math.max(0,(at-s.slotStartMs)/1000);if(Math.abs(a.currentTime-offset)>.08)a.currentTime=offset}catch{return false}if(!await ready(a,e)||!running||e!==epoch||now()>=s.slotEndMs)return false;const atPlay=now();try{const offset=Math.max(0,(atPlay-s.slotStartMs)/1000);if(Math.abs(a.currentTime-offset)>.30)a.currentTime=offset}catch{return false}if(active!==-1&&active!==target)tracks[active].pause();active=target;current=s;armEnd(e,s,target);level();try{await a.play();if(!running||e!==epoch||now()>=s.slotEndMs){a.pause();return false}report(true,'Aktualna izvorna glazbena dionica · zajednički raspored.');return true}catch{a.pause();stop();report(false,'Glazbu uređaj nije pokrenuo. Ponovno pokrenite slušanje.');return false}}
async function sync(e){if(!running||e!==epoch||pending||handoffBusy)return;pending=true;controller=new AbortController();const requestController=controller,timeout=setTimeout(()=>requestController.abort(),3500);let retry=30000;try{const sent=performance.now(),r=await fetch(ORIGIN+'/api/music/window',{credentials:'omit',cache:'no-store',signal:controller.signal}),x=await r.json();if(!running||e!==epoch)return;if(!r.ok||x.kind!=='immutable_music_window'||!Number.isFinite(x.serverNowMs)||x.segmentMs!==32000)throw Error();const received=performance.now();clock={server:x.serverNowMs+Math.min(500,(received-sent)/2),at:received};const c=x.current,n=x.next;if(ok(c)){if(await playSlot(c,e)){if(!running||e!==epoch)return;next=ok(n)&&n.slotStartMs===c.slotEndMs?n:null;if(next)preload(next,active===0?1:0);retry=Math.max(150,c.slotEndMs-now())}else{for(const a of tracks)a.pause();retry=3000}}else{for(const a of tracks)clearTrack(a);active=-1;current=next=null;report(false,'Glazbena dionica trenutačno nije dostupna. Bez ponavljanja stare glazbe.');retry=15000}}catch{if(running&&e===epoch){const t=now();if(ok(current)&&t!==null&&t<current.slotEndMs&&active>=0&&!tracks[active].paused){retry=Math.max(150,current.slotEndMs-t);report(true,'Aktualna dionica svira · sljedeći raspored se provjerava.')}else{for(const a of tracks)a.pause();report(false,'Glazbeni raspored trenutačno nije dostupan.');retry=15000}}}finally{clearTimeout(timeout);if(e===epoch){pending=false;controller=null;arm(e,retry)}}}
function start(){if(running)return;running=true;report(false,'Priključujem se trenutnoj glazbenoj dionici…');sync(++epoch)}function refresh(){if(!running)return;const t=now();if(ok(next)&&t!==null&&t>=next.slotStartMs-1000&&t<next.slotEndMs){arm(epoch,Math.max(1,next.slotStartMs-t));return}sync(epoch)}
for(const a of tracks){a.addEventListener('ended',()=>{if(running&&active>=0&&a===tracks[active]&&(!current||now()>=current.slotEndMs-300)){if(handoffBusy)return;if(ok(next)&&now()!==null){arm(epoch,Math.max(1,next.slotStartMs-now()));return}sync(epoch)}});a.loop=false}
level();return {start,stop,refresh,setLevel:(volume,mute)=>{vol=Math.max(0,Math.min(1,volume));muted=!!mute;level()},isRunning:()=>running};}

const musicTimeline=createMusicTimeline([bed,bedNext],(audible,message)=>{musicStatus=message;if(running)status(voiceStatus||'Zajednički raspored')});
function views(){return [...document.querySelectorAll('[data-aktual-news-start]')]}
function status(s){voiceStatus=s;const shown=running&&musicStatus?s+' · '+musicStatus:s;for(const node of document.querySelectorAll('[data-aktual-news-status]'))node.textContent=shown;for(const b of views()){b.textContent=running?'Ⅱ PAUZIRAJ AKTUAL NEWS':'▶ SLUŠAJ AKTUAL NEWS';b.setAttribute('aria-pressed',String(running))}if(integrated){const b=integrated.querySelector('[data-news-transport-toggle]');if(b){b.textContent=running?'Ⅱ':'▶';b.setAttribute('aria-label',running?'Pauziraj AKTUAL NEWS':'Pokreni AKTUAL NEWS')}const n=integrated.querySelector('[data-news-transport-status]');if(n)n.textContent=shown}}
function level(){audio.volume=master;audio.muted=muted;musicTimeline.setLevel(master*(running&&active&&!audio.paused?.07:.35),muted);}
function stopVoice(){clearTimeout(voiceEndTimer);active=null;audio.pause();audio.removeAttribute('src');audio.load();level()}
function pause(){epoch++;running=false;voiceClock=null;clearTimeout(pollTimer);controller?.abort();controller=null;pending=false;stopVoice();musicTimeline.stop();status('Zaustavljeno · sljedeće pokretanje prati zajednički raspored')}
function toggle(){if(running){pause();return}let e=++epoch;running=true;musicStatus='';level();status('Priključujem se zajedničkom rasporedu…');musicTimeline.start();poll(e)}
function valid(p){if(!p||p.kind!=='finite_shared_playout'||p.liveBroadcast!==false||!Number.isFinite(p.serverNowMs)||!Number.isFinite(p.bedEpochMs)||!['playing-scheduled-voice','not-started','exhausted','unavailable-scheduled-voice'].includes(p.status))return false;if(p.status!=='playing-scheduled-voice')return p.clip===null;const c=p.clip;return !!(c&&/^[a-f0-9]{64}$/.test(c.sha256||'')&&c.url==='/api/voice-clip/'+c.sha256+'.mp3'&&Number.isFinite(p.offsetMs)&&p.offsetMs>=0&&Number.isFinite(p.slotStartMs)&&Number.isFinite(p.slotEndMs)&&p.slotStartMs<=p.serverNowMs&&p.serverNowMs<p.slotEndMs&&Math.abs(p.offsetMs-(p.serverNowMs-p.slotStartMs))<1000&&Number.isFinite(c.durationMs)&&Date.parse(c.expiresAt)>p.serverNowMs&&p.slotEndMs<=Date.parse(c.expiresAt));}
function queuePoll(e,ms=5000){clearTimeout(pollTimer);if(running&&e===epoch)pollTimer=setTimeout(()=>poll(e),Math.max(100,Math.min(5000,ms)))}
const voiceNow=()=>voiceClock?voiceClock.server+performance.now()-voiceClock.at:null;
function alignVoice(e){const a=active,t=voiceNow();if(!running||e!==epoch||!a||t===null)return false;if(t<a.slotStart||t>=a.slotEnd){stopVoice();return false}if(audio.readyState<1||!Number.isFinite(audio.duration))return false;const offset=(t-a.slotStart)/1000;if(offset>=audio.duration-.05){stopVoice();return false}try{if(Math.abs(audio.currentTime-offset)>.30)audio.currentTime=offset;return true}catch{return false}}
function armVoiceEnd(e){clearTimeout(voiceEndTimer);const a=active,t=voiceNow();if(!a||t===null||!running||e!==epoch)return;voiceEndTimer=setTimeout(()=>{if(!running||e!==epoch||active!==a)return;if(voiceNow()<a.slotEnd){armVoiceEnd(e);return}stopVoice();queuePoll(e,100)},Math.max(1,a.slotEnd-t))}
function startVoice(p,e){let key=p.edition+'|'+p.clip.sha256+'|'+p.slotStartMs;if(active?.key===key){armVoiceEnd(e);if(!audio.paused)alignVoice(e);return}
 stopVoice();active={key,slotStart:p.slotStartMs,slotEnd:p.slotEndMs};const token=active;audio.src=ORIGIN+p.clip.url;const play=()=>{if(!running||e!==epoch||active!==token||!alignVoice(e))return;audio.play().catch(()=>{if(running&&e===epoch&&active===token){stopVoice();status('Govorna dionica se ne može pokrenuti · otvorite zasebnu stanicu.')}})};audio.addEventListener('loadedmetadata',play,{once:true});audio.load();armVoiceEnd(e);}
async function poll(e){if(!running||e!==epoch||pending)return;pending=true;controller=new AbortController();let delay=5000;const requestController=controller,timeout=setTimeout(()=>requestController.abort(),3500);try{const sent=performance.now(),r=await fetch(ORIGIN+'/api/playout',{credentials:'omit',cache:'no-store',signal:controller.signal});const p=await r.json();const received=performance.now();if(!running||e!==epoch)return;if(!r.ok||!valid(p))throw Error('invalid playout');const estimate=p.serverNowMs+Math.min(1000,Math.max(0,(received-sent)/2));if(voiceClock&&estimate<voiceNow()-5000)throw Error('stale playout clock');voiceClock={server:estimate,at:received};const t=voiceNow();if(p.status==='playing-scheduled-voice'&&t<p.slotEndMs){startVoice(p,e);delay=Math.max(100,Math.min(3000,p.slotEndMs-t+5));if(audio.paused)status('Priključujem aktualnu govornu dionicu…')}else{stopVoice();const start=p.status==='not-started'?p.activationMs:null;if(Number.isSafeInteger(start)&&start>p.serverNowMs&&start<=p.serverNowMs+86400000)delay=Math.max(100,start-t+5);else if(p.status==='playing-scheduled-voice')delay=100;status(p.status==='exhausted'?'Čeka se novi govorni program':'Trenutačno nema potvrđene govorne dionice')}}catch{if(running&&e===epoch){stopVoice();status('Govorni raspored trenutačno nije dostupan · otvorite zasebnu stanicu.')}}finally{clearTimeout(timeout);if(e===epoch){pending=false;controller=null;queuePoll(e,delay)}}}
audio.addEventListener('playing',()=>{if(!running||!active||!alignVoice(epoch)){audio.pause();return}level();status('Zajednički raspored · govorna dionica')});audio.addEventListener('ended',()=>{if(!running)return;audio.pause();level();if(active){const t=voiceNow();queuePoll(epoch,t===null?500:Math.max(100,active.slotEnd-t+5))}else queuePoll(epoch,100)});audio.addEventListener('pause',level);audio.addEventListener('error',()=>{if(!running||!active)return;stopVoice();status('Govorna dionica nedostupna');queuePoll(epoch,3000)});
function button(slot){const wrap=document.createElement('section');wrap.dataset.aktualNewsSlot=slot;wrap.setAttribute('aria-label','AKTUAL NEWS radio');wrap.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border:1px solid #43e2d4;border-radius:12px;background:linear-gradient(135deg,#102937,#24213b);color:white;margin:10px 0;';const b=document.createElement('button');b.type='button';b.dataset.aktualNewsStart='1';b.setAttribute('aria-pressed',String(running));b.style.cssText='flex:1;min-width:170px;min-height:44px;padding:10px 14px;font-weight:850;font-size:15px;cursor:pointer;border:0;border-radius:8px;background:linear-gradient(110deg,#3df1df,#a1d9ff,#ffadc4);color:#08232d';b.textContent=running?'Ⅱ PAUZIRAJ AKTUAL NEWS':'▶ SLUŠAJ AKTUAL NEWS';b.addEventListener('click',()=>{if(slot==='radio-list'){playlistSelected=true;connectTransport();}toggle()});const a=document.createElement('a');a.href=ORIGIN+'/';a.textContent='Otvori News Radio';a.style.cssText='color:#c3f4f3;font-size:12px;font-weight:700;text-decoration:underline;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;min-width:44px;max-width:100%;padding:0 6px;overflow-wrap:anywhere;outline-offset:2px';const s=document.createElement('span');s.dataset.aktualNewsStatus='1';s.setAttribute('role','status');s.setAttribute('aria-live','polite');s.style.cssText='flex-basis:100%;font-size:12px;color:#d4e4ed';s.textContent=running?(voiceStatus+' · '+musicStatus):'HR · SR · EN · DE';wrap.append(b,a,s);return wrap}
function stationList(){for(const b of document.querySelectorAll('button')){if(!/^01\s*Synthwave\b/i.test(b.innerText||''))continue;const p=b.parentElement;if(!p)continue;const buttons=[...p.children].filter(x=>x.tagName==='BUTTON');if(stationNames.every((name,i)=>new RegExp('^0'+(i+1)+'\\s*'+name.replace('-','\\-')+'\\b','i').test(buttons[i]?.innerText||'')))return p}return null}
function restoreTransport(){if(legacyRow&&legacyRow.isConnected)legacyRow.style.display=legacyDisplay;if(integrated&&integrated.isConnected)integrated.remove();legacyRow=null;integrated=null;}
function connectTransport(){if(!playlistSelected)return;const list=stationList();const panel=list?.parentElement?.parentElement;if(!panel)return;const old=panel.querySelector('button[aria-label="Pokreni radio"],button[aria-label="Pauziraj radio"],button[aria-label="Zaustavi radio"]');if(!old)return;const row=old.parentElement;if(integrated?.isConnected&&legacyRow===row)return;restoreTransport();if(/Pauziraj|Zaustavi/.test(old.getAttribute('aria-label')||''))old.click();legacyRow=row;legacyDisplay=row.style.display||'';row.style.display='none';const wrap=document.createElement('div');wrap.dataset.aktualNewsTransport='1';wrap.style.cssText='display:flex;align-items:center;gap:8px;color:white;min-height:48px';const play=document.createElement('button');play.type='button';play.dataset.newsTransportToggle='1';play.setAttribute('aria-label',running?'Pauziraj AKTUAL NEWS':'Pokreni AKTUAL NEWS');play.textContent=running?'Ⅱ':'▶';play.style.cssText='width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#29d9cc,#79ccff);color:#082632;border:0;font-size:21px;font-weight:850;cursor:pointer;flex:none';play.addEventListener('click',toggle);const info=document.createElement('div');info.style.cssText='min-width:0;flex:1';const title=document.createElement('strong');title.textContent='AKTUAL NEWS';title.style.cssText='display:block;font-size:14px;color:#8ff0e5';const note=document.createElement('div');note.dataset.newsTransportStatus='1';note.style.cssText='font-size:11px;color:#d4dde5';note.textContent=running?(voiceStatus+' · '+musicStatus):'Spremno · zajednički raspored';info.append(title,note);const vol=document.createElement('input');vol.type='range';vol.min='0';vol.max='1';vol.step='.05';vol.value=String(master);vol.setAttribute('aria-label','Glasnoća AKTUAL NEWS');vol.style.cssText='width:65px;accent-color:#38d9da';vol.addEventListener('input',()=>{master=Number(vol.value);muted=master===0;level()});const mute=document.createElement('button');mute.type='button';mute.textContent='🔊';mute.setAttribute('aria-label','Uključi ili isključi zvuk AKTUAL NEWS');mute.style.cssText='border:0;background:transparent;color:white;cursor:pointer';mute.addEventListener('click',()=>{muted=!muted;level();mute.textContent=muted?'🔇':'🔊'});wrap.append(play,info,mute,vol);row.insertAdjacentElement('afterend',wrap);integrated=wrap;}
document.addEventListener('click',e=>{if(!playlistSelected)return;const b=e.target.closest?.('button');if(!b)return;const list=stationList();if(list&&b.parentElement===list&&stationNames.some((n,i)=>new RegExp('^0'+(i+1)+'\\s*'+n.replace('-','\\-')+'\\b','i').test(b.innerText||''))){playlistSelected=false;restoreTransport();pause()}},true);
function mount(){if(!document.body)return;if(!audio.isConnected)document.body.appendChild(audio);if(!bed.isConnected)document.body.appendChild(bed);if(!bedNext.isConnected)document.body.appendChild(bedNext);const anchor=document.querySelector('.pl-root > .pl-breaking');let top=document.querySelector('[data-aktual-news-slot="header"]');if(anchor){if(!top){top=button('header');top.style.width='min(1110px,calc(100% - 24px))';top.style.margin='12px auto';anchor.insertAdjacentElement('afterend',top)}else if(anchor.nextElementSibling!==top){anchor.insertAdjacentElement('afterend',top)}}else if(!top){const main=document.querySelector('main');if(main){const h=main.querySelector('h1');if(h&&h.parentElement)h.insertAdjacentElement('afterend',button('header'));else if(main.parentElement)main.insertAdjacentElement('beforebegin',button('header'))}}
const list=stationList();if(list){if(!list.querySelector('[data-aktual-news-slot="radio-list"]'))list.prepend(button('radio-list'));const panel=list.parentElement?.parentElement;if(panel){for(const el of panel.querySelectorAll('div,span,p,small')){if(el.childElementCount===0&&/^6 stanica · 24\/7$/.test(el.textContent.trim()))el.textContent='7 postaja · 6 glazbenih + News';}}if(playlistSelected)connectTransport()}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();let requested=false;const observer=new MutationObserver(()=>{if(requested)return;requested=true;requestAnimationFrame(()=>{requested=false;mount()})});observer.observe(document.documentElement,{childList:true,subtree:true});document.addEventListener('visibilitychange',()=>{if(running&&!document.hidden){musicTimeline.refresh();alignVoice(epoch);queuePoll(epoch,100)}});window.addEventListener('pagehide',()=>{observer.disconnect();restoreTransport();pause()},{once:true});})();

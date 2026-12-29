(()=>{
 const script=document.currentScript
 // One position directly below the existing/common masthead, even for
 // query city pages. Separate from weather and the dynamic news desk.
 const positionCityNav=()=>{
  const nav=document.querySelector('[data-am-city-nav]')
  const header=document.querySelector('[data-am-shared-masthead],.pl-header')
  if(nav&&header&&header.nextElementSibling!==nav)header.after(nav)
  // Query-city SSR snapshots carry a generic station badge. Use the exact
  // active city already supplied by the existing navigation, not a feed guess.
  if(script.dataset.layoutOnly==='1'&&nav&&header){
   const active=nav.querySelector('[aria-current="page"]')
   const badge=header.querySelector('.pl-country-badge .name')
   if(active&&badge)badge.textContent=active.textContent
  }
 }
 const scheduleCityNav=()=>{
  if(document.readyState==='complete')positionCityNav()
  else window.addEventListener('load',positionCityNav,{once:true})
  setTimeout(positionCityNav,2200)
 }
 scheduleCityNav()
 if(script.dataset.layoutOnly==='1')return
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
  positionCityNav()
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
